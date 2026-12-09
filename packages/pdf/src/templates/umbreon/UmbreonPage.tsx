import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { TemplateStyleContext, TemplateStyleSlots } from "../shared/types";
import type { LayoutPage, ResumeData } from "@reactive-resume/schema/resume/data";
import { useMemo } from "react";
import { isDarkColor, parseColorString } from "@reactive-resume/utils/color";
import { Page, StyleSheet, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { PhosphorIcon } from "../../forme/icons";
import { findSection, getResumeSectionTitle } from "../../section-title";
import { SemanticNodeKeyProvider, useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import { templateMessages } from "../messages";
import { getPrimaryTint } from "../shared/color-helpers";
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
// The reference design's banner is a 10rem photo strip with the coloured band across its middle at 80% opacity.
// Without the photo, the sidebar grey stands in for it, above and below the band.
const bannerHeight = 84;
const bannerBandOpacity = 0.8;
// Main-column section icons are as tall as the reference design's (2.5rem), measured against the heading size.
const mainHeadingIconScale = 2.15;
const ruleWidth = 1.5;
const hidden = { display: "none" } satisfies Style;
const hiddenIcon = { style: { display: "none" } } as const;

/**
 * A full-width page after the first that prints the projects section is a projects page: a banner opens it and its
 * entries, the projects and any section beside them (such as project work kept as experience), are styled as projects.
 */
const isProjectsPage = (page: LayoutPage, data: ResumeData) =>
	page.fullWidth && filterSections(page.main, data).includes("projects");

export function UmbreonPage({ page, pageSize, pageMinHeightStyle, showHeader, pageNumber }: TemplatePageProps) {
	const data = useRender();
	const projectPage = !showHeader && isProjectsPage(page, data);
	const { colors, styles, leadStyles, projectsFollowIcon } = useUmbreonTemplate(projectPage);
	const pageNodeKey = semanticNodeKeys.page(pageNumber);
	const headerNodeKey = semanticNodeKeys.header(semanticNodeKeys.region(pageNodeKey, "header"));
	const { style: pageStyle, size, ...pageProps } = useResolvedNode(pageNodeKey);
	const main = useRenderedSectionIds(pageNodeKey, filterSections(page.main, data));
	const sidebar = useRenderedSectionIds(pageNodeKey, filterSections(page.sidebar, data));
	const sidebarWidth = `${data.metadata.layout.sidebarWidth}%` as const;
	// The first page points ahead when a projects page follows.
	const projectsFollow =
		showHeader && data.metadata.layout.pages.some((later, index) => index >= pageNumber && isProjectsPage(later, data));
	// A projects page opens with a banner carrying its first section's title, in place of that section's heading.
	const [lead, ...rest] = main;
	const projectsBanner =
		projectPage && lead !== undefined && findSection(data, lead)?.showHeading !== false ? lead : undefined;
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
					<View
						style={composeStyles(
							styles.bannerBackdrop,
							data.basics.headline ? styles.bannerStripesWithHeadline : styles.bannerStripes,
						)}
					>
						<SemanticHeaderView style={styles.banner}>
							<Heading style={styles.name}>{data.basics.name}</Heading>
							{data.basics.headline && <Text style={styles.headline}>{data.basics.headline}</Text>}
						</SemanticHeaderView>
					</View>
				)}
				<View style={styles.columns}>
					<SemanticRegionView region="main" style={styles.main}>
						{page.fullWidth && details}
						{projectsBanner ? (
							<>
								<View style={styles.projectBannerBackdrop}>
									<View style={styles.projectBanner}>
										<Heading bindSemanticNode={false} style={styles.projectBannerTitle}>
											{getResumeSectionTitle(data, projectsBanner)}
										</Heading>
									</View>
								</View>
								<TemplateProvider pageNodeKey={pageNodeKey} styles={leadStyles} colors={colors}>
									<Section section={projectsBanner} placement="main" />
								</TemplateProvider>
								{rest.map((section) => (
									<Section key={section} section={section} placement="main" />
								))}
							</>
						) : (
							main.map((section) => <Section key={section} section={section} placement="main" />)
						)}
						{projectsFollow && <ProjectsFollow styles={styles} icon={projectsFollowIcon} />}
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

type UmbreonStyles = ReturnType<typeof useUmbreonTemplate>["styles"];

function HeaderDetails({ styles, fullWidth }: { styles: UmbreonStyles; fullWidth: boolean }) {
	const { basics, picture, metadata } = useRender();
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
		<SemanticTemplatePartView partKeys={["header-details"]} style={fullWidth ? styles.inlineDetails : styles.details}>
			{hasPicture && (
				<View style={styles.portrait}>
					<SemanticHeaderPicture src={picture.url} style={styles.picture} />
				</View>
			)}
			{hasContacts && (
				<View style={fullWidth ? styles.inlineContacts : styles.personalDetails}>
					{!fullWidth && (
						// The rule sits on a box around the text: Forme stretches a bordered text over continued sidebars.
						<View style={styles.sidebarHeading}>
							<Heading bindSemanticNode={false} style={styles.sidebarHeadingText}>
								{templateMessages(metadata.page.locale).umbreonPersonalDetails}
							</Heading>
						</View>
					)}
					<SemanticContactListView style={fullWidth ? styles.inlineContacts : styles.contacts}>
						<EmailContactItem email={basics.email} {...contactProps} />
						<PhoneContactItem phone={basics.phone} {...contactProps} />
						<LocationContactItem location={basics.location} {...contactProps} />
						<WebsiteContactItem website={basics.website} {...contactProps} />
						{basics.customFields.map((field) => (
							<CustomFieldContactItem key={field.id} field={field} {...contactProps} />
						))}
					</SemanticContactListView>
				</View>
			)}
		</SemanticTemplatePartView>
	);
}

/** The closing line of the first page, as in the reference design: "Projekte auf Folgeseite »". */
function ProjectsFollow({ styles, icon }: { styles: UmbreonStyles; icon: { size: number; color: string } }) {
	const { metadata } = useRender();

	return (
		<View wrap={false} style={styles.projectsFollow}>
			<Heading bindSemanticNode={false} style={styles.projectsFollowText}>
				{templateMessages(metadata.page.locale).umbreonProjectsFollow}
			</Heading>
			{!metadata.page.hideSectionIcons && <PhosphorIcon name="caret-double-right" {...icon} />}
		</View>
	);
}

/** `color` laid over `backdrop` at `opacity`, flattened to one opaque hex colour. */
function flattenOver(color: string, backdrop: string, opacity: number) {
	const top = parseColorString(color);
	const bottom = parseColorString(backdrop);
	if (!top || !bottom) return color;
	const channel = (a: number, b: number) =>
		Math.round(a * opacity + b * (1 - opacity))
			.toString(16)
			.padStart(2, "0");
	return `#${channel(top.r, bottom.r)}${channel(top.g, bottom.g)}${channel(top.b, bottom.b)}`;
}

function useUmbreonTemplate(projectPage: boolean) {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();

	return useMemo(() => {
		const colors = { foreground, background, primary, sidebarForeground, sidebarBackground };
		const { heading, body } = metadata.typography;
		const band = flattenOver(primary, sidebarBackground, bannerBandOpacity);
		const bannerText = isDarkColor(band) ? "#FFFFFF" : "#161616";
		const accent = ({ placement }: TemplateStyleContext) => (placement === "sidebar" ? sidebarForeground : primary);
		const textColor = ({ placement }: TemplateStyleContext) =>
			placement === "sidebar" ? sidebarForeground : foreground;
		// The reference design sets sidebar text at weight 500; only use it when the body font carries that weight.
		const sidebarWeight = body.fontWeights.includes("500") ? 500 : undefined;
		const sidebarTextStyle = { color: sidebarForeground, ...(sidebarWeight ? { fontWeight: sidebarWeight } : {}) };
		const padding = {
			paddingHorizontal: metrics.page.paddingHorizontal,
			paddingVertical: metrics.page.paddingVertical,
		};
		// The reference design measures in rem, 16px at a 16px body: the body size here.
		const rem = body.fontSize;
		const bandPadding = { paddingVertical: rem * 0.75, paddingHorizontal: metrics.page.paddingHorizontal };
		const nameFontSize = heading.fontSize * 1.5;
		const showSectionIcons = !metadata.page.hideSectionIcons;
		const mainHeadingLineHeight = showSectionIcons ? mainHeadingIconScale : undefined;
		const mainHeadingIconSize = heading.fontSize * mainHeadingIconScale;
		// Grey strips above and below the band make up the rest of the banner's height. Measured rather than centred:
		// Forme doesn't centre a child in a container that only has a minimum height.
		const nameBand = nameFontSize * headerNameLineHeight + 2 * bandPadding.paddingVertical;
		const headlineLine = body.fontSize * 1.15 * body.lineHeight + metrics.gapY(0.35);
		const stripe = (bandHeight: number) => Math.max(0, (bannerHeight - bandHeight) / 2);
		const projectsStripe = stripe(nameBand);
		const projectInset = rem * 0.75;
		const projectBar = r.rtl
			? { borderRightWidth: 3, borderRightColor: primary, paddingRight: projectInset }
			: { borderLeftWidth: 3, borderLeftColor: primary, paddingLeft: projectInset };
		const projectHeaderInset = r.rtl
			? { marginRight: -projectInset, paddingRight: projectInset, paddingLeft: projectInset }
			: { marginLeft: -projectInset, paddingLeft: projectInset, paddingRight: projectInset };
		const mainHeadingLine = mainHeadingLineHeight ? { lineHeight: mainHeadingLineHeight } : {};
		const mainHeading = {
			color: foreground,
			borderBottomWidth: ruleWidth,
			borderBottomColor: foreground,
			paddingBottom: rem * 0.5,
			...mainHeadingLine,
		} satisfies Style;
		const sidebarHeading = {
			...sidebarTextStyle,
			fontWeight: 700,
			fontSize: heading.fontSize,
			borderBottomWidth: ruleWidth,
			borderBottomColor: sidebarForeground,
			paddingTop: rem * 0.25,
			paddingBottom: rem * 0.25,
			marginBottom: rem * 0.75,
		} satisfies Style;
		const styles = StyleSheet.create({
			...base,
			page: { ...base.page, paddingVertical: metrics.page.paddingVertical },
			bannerBackdrop: {
				backgroundColor: sidebarBackground,
				marginTop: -metrics.page.paddingVertical,
			},
			bannerStripes: { paddingVertical: stripe(nameBand) },
			bannerStripesWithHeadline: { paddingVertical: stripe(nameBand + headlineLine) },
			banner: {
				...bandPadding,
				backgroundColor: band,
				...r.headerIdentity,
				rowGap: metrics.gapY(0.35),
			},
			name: { color: bannerText, fontSize: nameFontSize, lineHeight: headerNameLineHeight },
			headline: { color: bannerText, fontSize: body.fontSize * 1.15 },
			sidebarText: sidebarTextStyle,
			sidebarHeading: {
				borderBottomWidth: ruleWidth,
				borderBottomColor: sidebarForeground,
				paddingTop: sidebarHeading.paddingTop,
				paddingBottom: sidebarHeading.paddingBottom,
			},
			sidebarHeadingText: {
				color: sidebarForeground,
				fontWeight: sidebarHeading.fontWeight,
				fontSize: sidebarHeading.fontSize,
			},
			columns: { flexDirection: r.columns },
			main: {
				rowGap: metrics.sectionGap,
				...padding,
				// The first section opens 24pt (32px) below the banner.
				paddingTop: projectPage ? padding.paddingVertical : 24,
				flex: 1,
				minWidth: 0,
			},
			sidebar: {
				paddingHorizontal: rem * 1.25,
				// The portrait sits 12pt (16px) below the banner.
				paddingTop: 12,
				paddingBottom: padding.paddingVertical,
				flexShrink: 0,
				rowGap: metrics.sectionGap * 0.75,
			},
			sections: { rowGap: metrics.sectionGap * 0.75 },
			details: { rowGap: rem * 1.5 },
			portrait: { alignItems: "center" },
			picture: { ...base.picture, maxWidth: "100%" },
			personalDetails: { rowGap: rem * 0.75 },
			inlineDetails: { flexDirection: r.row, alignItems: "center", columnGap: metrics.columnGap },
			contacts: { rowGap: metrics.gapY(0.35) },
			inlineContacts: {
				flex: 1,
				flexDirection: r.row,
				flexWrap: "wrap",
				rowGap: metrics.gapY(0.45),
				columnGap: metrics.columnGap,
			},
			contactItem: { flexDirection: r.row, alignItems: "center", columnGap: metrics.gapX(0.5), maxWidth: "100%" },
			projectsFollow: {
				borderBottomWidth: mainHeading.borderBottomWidth,
				borderBottomColor: mainHeading.borderBottomColor,
				paddingBottom: mainHeading.paddingBottom,
				flexDirection: r.row,
				justifyContent: "space-between",
				alignItems: "center",
			},
			projectsFollowText: { color: foreground, fontSize: heading.fontSize, ...mainHeadingLine },
			section: { rowGap: metrics.gapY(0.5) },
			item: { rowGap: metrics.gapY(0.25) },
			projectItem: { ...projectBar, rowGap: metrics.gapY(0.75) },
			projectItemHeader: {
				// Forme flattens the tint over the white page.
				backgroundColor: getPrimaryTint(primary, 0.08),
				...projectHeaderInset,
				paddingTop: rem * 0.5,
				paddingBottom: rem * 0.5,
			},
			projectRichHeading: {
				borderTopWidth: 1,
				borderBottomWidth: 1,
				borderColor: foreground,
				paddingTop: rem * 0.5,
				paddingBottom: rem * 0.5,
				paddingLeft: rem * 0.75,
				paddingRight: rem * 0.75,
				marginTop: rem * 0.25,
			},
			// The projects banner is drawn by the page, as the first page's is: nested views centre the band between the
			// grey strips. On a section heading, Forme drops a text box's padding and draws wide borders off centre.
			projectBannerBackdrop: {
				backgroundColor: sidebarBackground,
				paddingVertical: projectsStripe,
				marginTop: -2 * metrics.page.paddingVertical,
				marginLeft: -metrics.page.paddingHorizontal,
				marginRight: -metrics.page.paddingHorizontal,
				// The first entry opens 24pt (32px) below the banner, as on the first page, whatever the section gap.
				marginBottom: 24 - metrics.sectionGap,
			},
			projectBanner: { ...bandPadding, backgroundColor: band, ...r.headerIdentity },
			projectBannerTitle: { color: bannerText, fontSize: nameFontSize, lineHeight: headerNameLineHeight },
		});

		const templateStyles = {
			...styles,
			text: (context) => ({
				...base.text,
				...(context.placement === "sidebar" ? sidebarTextStyle : { color: foreground }),
			}),
			heading: (context) => ({ ...base.heading, color: textColor(context) }),
			link: (context) => ({ ...base.link, color: textColor(context) }),
			richParagraph: (context) => ({ ...base.richParagraph, color: textColor(context) }),
			richListItemMarker: (context) => ({ ...base.richListItemMarker, color: textColor(context) }),
			richListItemContent: (context) => ({ ...base.richListItemContent, color: textColor(context) }),
			...(projectPage ? { richHeading: styles.projectRichHeading } : {}),
			sectionHeading: (context) => (context.placement === "sidebar" ? sidebarHeading : mainHeading),
			// The icon comes first, so a reversed row ends with it. Where the icon is hidden the heading is a column:
			// Forme stretches a row nested in the splitting columns row down the page when the sidebar breaks.
			sectionHeadingContainer: ({ placement }) =>
				placement === "sidebar"
					? { flexDirection: "column", alignItems: r.rtl ? "flex-end" : "flex-start" }
					: { flexDirection: r.rtl ? "row" : "row-reverse", justifyContent: "space-between" },
			// The reference design draws icons only beside main-column headings, never in the sidebar.
			sectionHeadingIcon: (context) =>
				context.placement === "sidebar" ? hiddenIcon : { color: foreground, size: mainHeadingIconSize },
			// One line per skill: a fixed name column of 30%, long names wrapping, leaves the keywords most of the row.
			inlineSkillsName: ({ placement }) => (placement === "main" ? { width: "30%" } : {}),
			// Skill keywords read at body size beside their names, as in the reference design.
			small: ({ placement }) => (placement === "main" ? { fontSize: body.fontSize } : base.small),
			sectionItemHeader: projectPage ? styles.projectItemHeader : {},
			sectionItems: ({ placement }) =>
				projectPage ? { rowGap: rem * 1.5 } : placement === "sidebar" ? { rowGap: metrics.itemGapY * 0.65 } : {},
			...(projectPage ? { item: styles.projectItem } : {}),
			levelItem: (context) => ({ borderColor: accent(context) }),
			levelItemActive: (context) => ({ backgroundColor: accent(context) }),
			icon: createIconSlot({ metadata, accentFor: accent }),
		} satisfies TemplateStyleSlots & Omit<typeof styles, keyof TemplateStyleSlots>;

		return {
			colors,
			styles: templateStyles,
			// The section a projects page's banner introduces goes without its own heading.
			leadStyles: {
				...templateStyles,
				sectionHeading: hidden,
				sectionHeadingContainer: hidden,
				sectionHeadingIcon: hiddenIcon,
			},
			projectsFollowIcon: { size: mainHeadingIconSize, color: foreground },
		};
	}, [metadata, r, foreground, background, primary, metrics, base, projectPage]);
}
