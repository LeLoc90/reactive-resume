import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { TemplateStyleContext, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { contrastOnWhite } from "@reactive-resume/utils/color";
import { Page, StyleSheet, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { SemanticNodeKeyProvider, useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import {
	CustomFieldContactItem,
	EmailContactItem,
	hasContactDetails,
	LocationContactItem,
	PhoneContactItem,
	WebsiteContactItem,
} from "../shared/contact-item";
import { TemplateProvider } from "../shared/context";
import { filterSections } from "../shared/filtering";
import { hasTemplatePicture } from "../shared/picture";
import {
	Heading,
	SemanticContactListView,
	SemanticHeaderPicture,
	SemanticHeaderView,
	SemanticRegionView,
	SemanticTemplatePartView,
	Text,
} from "../shared/primitives";
import { Section } from "../shared/sections";
import { SidebarBackground } from "../shared/sidebar-background";
import { composeStyles, headerNameLineHeight } from "../shared/styles";
import { createIconSlot, useTemplateBase } from "../shared/template-base";

const sidebarBackground = "#3D3D3D";
const sidebarForeground = "#FFFFFF";

export function UmbreonPage({ page, pageSize, pageMinHeightStyle, showHeader, pageNumber }: TemplatePageProps) {
	const data = useRender();
	const projectPage = !showHeader && isUmbreonProjectsPage(page);
	const { colors, styles } = useUmbreonTemplate(projectPage);
	const pageNodeKey = semanticNodeKeys.page(pageNumber);
	const headerNodeKey = semanticNodeKeys.header(semanticNodeKeys.region(pageNodeKey, "header"));
	const { style: pageStyle, size, ...pageProps } = useResolvedNode(pageNodeKey);
	const main = useRenderedSectionIds(pageNodeKey, filterSections(page.main, data));
	const sidebar = useRenderedSectionIds(pageNodeKey, filterSections(page.sidebar, data));
	const sidebarWidth = `${data.metadata.layout.sidebarWidth}%` as const;
	const details = showHeader && (
		<SemanticNodeKeyProvider nodeKey={headerNodeKey}>
			<HeaderDetails styles={styles} fullWidth={page.fullWidth} />
		</SemanticNodeKeyProvider>
	);

	return (
		<Page {...pageProps} size={size ?? pageSize} style={composeStyles(styles.page, pageMinHeightStyle, pageStyle)}>
			<TemplateProvider pageNodeKey={pageNodeKey} styles={styles} colors={colors}>
				{!page.fullWidth && <SidebarBackground end width={sidebarWidth} color={sidebarBackground} />}
				{showHeader && (
					<SemanticHeaderView style={styles.banner}>
						<Heading style={styles.name}>{data.basics.name}</Heading>
						{data.basics.headline && <Text style={styles.headline}>{data.basics.headline}</Text>}
					</SemanticHeaderView>
				)}
				<View style={styles.columns}>
					<SemanticRegionView region="main" style={styles.main}>
						{page.fullWidth && details}
						{main.map((section) => (
							<Section key={section} section={section} placement="main" />
						))}
					</SemanticRegionView>
					{!page.fullWidth && (
						<View style={composeStyles(styles.sidebar, { width: sidebarWidth })}>
							{details}
							<SemanticRegionView region="sidebar" style={styles.sections}>
								{sidebar.map((section) => (
									<Section key={section} section={section} placement="sidebar" />
								))}
							</SemanticRegionView>
						</View>
					)}
				</View>
			</TemplateProvider>
		</Page>
	);
}

function HeaderDetails({
	styles,
	fullWidth,
}: {
	styles: ReturnType<typeof useUmbreonTemplate>["styles"];
	fullWidth: boolean;
}) {
	const { basics, picture } = useRender();
	const hasPicture = hasTemplatePicture(picture);
	const hasContacts = hasContactDetails(basics);
	if (!hasPicture && !hasContacts) return null;

	const textStyle = fullWidth ? undefined : styles.sidebarText;
	const contactProps = {
		style: styles.contactItem,
		textStyle,
		...(fullWidth ? {} : { iconColor: sidebarForeground }),
	};

	return (
		<SemanticTemplatePartView partKeys={["header-details"]} style={fullWidth ? styles.inlineDetails : styles.sections}>
			{hasPicture && (
				<View style={styles.portrait}>
					<SemanticHeaderPicture src={picture.url} style={styles.picture} />
				</View>
			)}
			{hasContacts && (
				<SemanticContactListView style={fullWidth ? styles.inlineContacts : styles.contacts}>
					<EmailContactItem email={basics.email} {...contactProps} />
					<PhoneContactItem phone={basics.phone} {...contactProps} />
					<LocationContactItem location={basics.location} {...contactProps} />
					<WebsiteContactItem website={basics.website} {...contactProps} />
					{basics.customFields.map((field) => (
						<CustomFieldContactItem key={field.id} field={field} {...contactProps} />
					))}
				</SemanticContactListView>
			)}
		</SemanticTemplatePartView>
	);
}

export function isUmbreonProjectsPage(page: TemplatePageProps["page"]) {
	return page.fullWidth && page.main.length === 1 && page.main[0] === "projects" && page.sidebar.length === 0;
}

function useUmbreonTemplate(projectPage: boolean) {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const colors = { foreground, background, primary, sidebarForeground, sidebarBackground };
		const bannerText = contrastOnWhite(metadata.design.colors.primary) >= 4.5 ? "#FFFFFF" : "#161616";
		const accent = ({ placement }: TemplateStyleContext) => (placement === "sidebar" ? sidebarForeground : primary);
		const textColor = ({ placement }: TemplateStyleContext) =>
			placement === "sidebar" ? sidebarForeground : foreground;
		const sections = { rowGap: metrics.sectionGap };
		const padding = {
			paddingHorizontal: metrics.page.paddingHorizontal,
			paddingVertical: metrics.page.paddingVertical,
		};
		const band = {
			...padding,
			backgroundColor: primary,
			borderTopWidth: 7,
			borderBottomWidth: 7,
			borderColor: sidebarBackground,
		} satisfies Style;
		const styles = StyleSheet.create({
			...base,
			page: { ...base.page, paddingVertical: metrics.page.paddingVertical },
			banner: {
				...band,
				marginTop: -metrics.page.paddingVertical,
				...r.headerIdentity,
				rowGap: metrics.gapY(0.35),
			},
			name: {
				color: bannerText,
				fontSize: metadata.typography.heading.fontSize * 1.65,
				lineHeight: headerNameLineHeight,
			},
			headline: { color: bannerText, fontSize: metadata.typography.body.fontSize * 1.15 },
			sidebarText: { color: sidebarForeground },
			columns: { flexDirection: r.columns },
			main: {
				...sections,
				...padding,
				paddingTop: padding.paddingVertical + (projectPage ? 0 : metrics.gapY(1)),
				flex: 1,
				minWidth: 0,
			},
			sidebar: { ...padding, flexShrink: 0, rowGap: metrics.sectionGap * 0.8 },
			sections: { rowGap: metrics.sectionGap * 0.8 },
			portrait: { alignItems: "center" },
			picture: { ...base.picture, maxWidth: "100%" },
			inlineDetails: { flexDirection: r.row, alignItems: "center", columnGap: metrics.columnGap },
			contacts: {
				rowGap: metrics.gapY(0.35),
				borderTopWidth: 0.75,
				borderTopColor: sidebarForeground,
				paddingTop: metrics.gapY(0.65),
			},
			inlineContacts: {
				flex: 1,
				flexDirection: r.row,
				flexWrap: "wrap",
				rowGap: metrics.gapY(0.45),
				columnGap: metrics.columnGap,
			},
			contactItem: { flexDirection: r.row, alignItems: "center", columnGap: metrics.gapX(0.5), maxWidth: "100%" },
			section: { rowGap: metrics.gapY(0.5) },
			item: { rowGap: metrics.gapY(0.25) },
			projectHeading: {
				backgroundColor: band.backgroundColor,
				borderColor: band.borderColor,
				borderTopWidth: band.borderTopWidth,
				borderBottomWidth: band.borderBottomWidth,
				paddingTop: padding.paddingVertical,
				paddingBottom: padding.paddingVertical,
				paddingLeft: padding.paddingHorizontal,
				paddingRight: padding.paddingHorizontal,
				marginTop: -2 * metrics.page.paddingVertical,
				marginLeft: -metrics.page.paddingHorizontal,
				marginRight: -metrics.page.paddingHorizontal,
				marginBottom: metrics.gapY(1.25),
				color: bannerText,
				fontSize: metadata.typography.heading.fontSize * 1.4,
			},
		});

		return {
			colors,
			styles: {
				...styles,
				text: (context) => ({ ...base.text, color: textColor(context) }),
				heading: (context) => ({ ...base.heading, color: textColor(context) }),
				link: (context) => ({ ...base.link, color: textColor(context) }),
				richParagraph: (context) => ({ ...base.richParagraph, color: textColor(context) }),
				richListItemMarker: (context) => ({ ...base.richListItemMarker, color: textColor(context) }),
				richListItemContent: (context) => ({ ...base.richListItemContent, color: textColor(context) }),
				sectionHeading: (context) =>
					projectPage
						? styles.projectHeading
						: {
								color: textColor(context),
								borderTopWidth: context.placement === "main" ? 0.75 : 0,
								borderBottomWidth: 0.75,
								borderColor: textColor(context),
								paddingTop: metrics.gapY(0.45),
								paddingBottom: metrics.gapY(0.45),
							},
				sectionHeadingContainer: {
					flexDirection: r.rtl ? "row" : "row-reverse",
					justifyContent: "space-between",
				},
				sectionHeadingIcon: (context) => ({
					color: projectPage ? bannerText : textColor(context),
					size: metadata.typography.heading.fontSize * 1.15,
				}),
				sectionItemHeader: projectPage
					? {
							borderTopWidth: 0.75,
							borderBottomWidth: 0.75,
							borderColor: foreground,
							paddingTop: metrics.gapY(0.5),
							paddingBottom: metrics.gapY(0.5),
						}
					: {},
				sectionItems: ({ placement }) =>
					projectPage
						? { rowGap: metrics.itemGapY * 2 }
						: placement === "sidebar"
							? { rowGap: metrics.itemGapY * 0.65 }
							: {},
				levelItem: (context) => ({ borderColor: accent(context) }),
				levelItemActive: (context) => ({ backgroundColor: accent(context) }),
				icon: createIconSlot({ metadata, accentFor: accent }),
			} satisfies TemplateStyleSlots & Omit<typeof styles, keyof TemplateStyleSlots>,
		};
	}, [metadata, r, foreground, background, primary, metrics, base, projectPage]);
}
