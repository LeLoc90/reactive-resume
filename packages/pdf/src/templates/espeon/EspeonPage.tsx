import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import { useMemo } from "react";
import { Page, StyleSheet, Svg, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import { TemplateProvider } from "../shared/context";
import { filterSections } from "../shared/filtering";
import { getDateColumnMetrics, inlineSkillsColumnGap } from "../shared/metrics";
import { SemanticRegionView } from "../shared/primitives";
import { Section } from "../shared/sections";
import { composeStyles, headerNameLineHeight } from "../shared/styles";
import { createIconSlot, TemplateHeader, useTemplateBase } from "../shared/template-base";
import { espeonContactIcons } from "./contact-icons";

const startCorner = { position: "absolute", left: 0, top: 0, width: 184, height: 150 } satisfies Style;
const endCorner = { position: "absolute", right: 0, top: 0, width: 23, height: 141 } satisfies Style;
const startCornerViewBox = `0 0 ${startCorner.width} ${startCorner.height}`;
// Every page carries the large triangle. The small one beneath it and the letterhead rule belong to the first page:
// drawn inside the letterhead, they print once, where repeated corner marks would cover a later page's first heading.
// The letterhead repeats the large triangle over its rule, which passes under it.
const pageMark = (color: string) => `<path fill="${color}" d="M0 0h38v38Z"/>`;
const letterheadMarks = (color: string) =>
	`<path fill="none" stroke="#D2D2D2" stroke-width="2" d="M37 56V20h145v6"/><path fill="${color}" d="M0 0h38v38ZM21 31l24 25H21Z"/>`;
const markerColor = "#666666";
// PDF coordinates are in points. At 96 dpi, 8 px is 6 pt, 4 px is 3 pt and 32 px is 24 pt.
const headingInset = 6;
const contentInset = headingInset + 3;
const headerSectionGap = 24;
// Pages without the letterhead start 18pt (24px) lower, so the corner marks don't cover their first heading.
const laterPageOffset = 18;

export function EspeonPage({ page, pageSize, pageMinHeightStyle, showHeader, pageNumber }: TemplatePageProps) {
	const data = useRender();
	const pageNodeKey = semanticNodeKeys.page(pageNumber);
	const { style, size, ...pageProps } = useResolvedNode(pageNodeKey);
	const { colors, styles } = useEspeonTemplate();
	const main = useRenderedSectionIds(pageNodeKey, filterSections(page.main, data));
	const sidebar = useRenderedSectionIds(pageNodeKey, filterSections(page.sidebar, data));
	const summaryStartsMain = main[0] === "summary" && !data.summary.showHeading;
	const hasSections = main.length > (summaryStartsMain ? 1 : 0) || (!page.fullWidth && sidebar.length > 0);
	const spaceAfterHeader = showHeader && hasSections ? styles.afterLetterhead : undefined;

	return (
		<Page
			{...pageProps}
			size={size ?? pageSize}
			style={composeStyles(styles.page, showHeader ? undefined : styles.laterPage, pageMinHeightStyle, style)}
		>
			<TemplateProvider pageNodeKey={pageNodeKey} styles={styles} colors={colors}>
				<View fixed style={startCorner}>
					<Svg
						width={startCorner.width}
						height={startCorner.height}
						viewBox={startCornerViewBox}
						content={pageMark(colors.primary)}
					/>
				</View>
				<View fixed style={endCorner}>
					<Svg
						width={endCorner.width}
						height={endCorner.height}
						viewBox="0 0 23 141"
						content={`<path fill="${colors.primary}" d="M23 0 0 23v34l10 10v61l13 13Z"/>`}
					/>
				</View>
				{showHeader && (
					<TemplateHeader
						phoneIcon="device-mobile"
						locationBadge
						decoration={
							<>
								<View style={styles.letterheadCorner}>
									<Svg
										width={startCorner.width}
										height={startCorner.height}
										viewBox={startCornerViewBox}
										content={letterheadMarks(colors.primary)}
									/>
								</View>
								<View
									style={composeStyles(styles.letterheadFrame, summaryStartsMain ? styles.frameToSummary : undefined)}
								/>
							</>
						}
						styles={{
							...styles.letterhead,
							header: {
								...styles.letterhead.header,
								...(summaryStartsMain ? undefined : spaceAfterHeader),
							},
						}}
					/>
				)}

				<SemanticRegionView region="main" style={styles.sectionGroup}>
					{main.map((section) =>
						showHeader && section === "summary" && !data.summary.showHeading ? (
							<View
								key={section}
								style={composeStyles(styles.summaryInset, summaryStartsMain ? spaceAfterHeader : undefined)}
							>
								<Section section={section} placement="main" />
							</View>
						) : (
							<Section key={section} section={section} placement="main" />
						),
					)}
				</SemanticRegionView>
				{!page.fullWidth && (
					<SemanticRegionView region="sidebar" style={styles.sectionGroup}>
						{sidebar.map((section) => (
							<Section key={section} section={section} placement="sidebar" />
						))}
					</SemanticRegionView>
				)}
			</TemplateProvider>
		</Page>
	);
}

function useEspeonTemplate() {
	const { metadata, r, foreground, background, primary, metrics, base } = useTemplateBase();
	return useMemo(() => {
		const colors = { foreground, background, primary };
		const sectionGap = metrics.gapY(2.5);
		const inset = metrics.page.paddingHorizontal * 3;
		const startPadding = (width: number) => (r.rtl ? { paddingRight: width } : { paddingLeft: width });
		const headerInset = startPadding(inset);
		const markerSize = metadata.typography.body.fontSize * 0.62;
		const headingMarkerSize = metadata.typography.heading.fontSize * 0.75;
		const { dateWidth, dateGap } = getDateColumnMetrics(metadata.typography.body.fontSize, metrics.itemGapX, "espeon");
		const accentFor = () => primary;
		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				paddingHorizontal: metrics.page.paddingHorizontal,
				paddingVertical: metrics.page.paddingVertical,
				rowGap: sectionGap,
			},
			laterPage: { paddingTop: metrics.page.paddingVertical + laterPageOffset },
			sectionGroup: { rowGap: sectionGap },
			summaryInset: startPadding(inset - contentInset),
			afterLetterhead: { marginBottom: Math.max(0, headerSectionGap - sectionGap) },
			// The letterhead sits inside the page padding; this places its corner marks on the page's corner.
			letterheadCorner: {
				...startCorner,
				left: -metrics.page.paddingHorizontal,
				top: -metrics.page.paddingVertical,
			},
			letterheadFrame: {
				position: "absolute",
				left: 36 - metrics.page.paddingHorizontal,
				top: 56 - metrics.page.paddingVertical,
				bottom: 0,
				width: 43,
				borderColor: "#D2D2D2",
				borderLeftWidth: 2,
				borderBottomWidth: 2,
			},
			frameToSummary: {
				bottom: -(sectionGap + metadata.typography.body.fontSize * metadata.typography.body.lineHeight * 0.5),
			},
			section: { rowGap: metrics.gapY(1.75) },
			sectionItems: startPadding(contentInset),
			inlineSkillsName: { width: dateWidth + dateGap - inlineSkillsColumnGap },
			// SectionShell adds one point before the heading text when it draws an icon.
			sectionHeadingContainer: { columnGap: Math.max(0, markerSize + metrics.itemGapX - headingMarkerSize - 1) },
			item: { rowGap: metrics.gapY(0.35) },
			richListItemMarker: { ...base.richListItemMarker, color: markerColor },
			sectionHeading: {
				color: primary,
				textTransform: "uppercase",
				borderBottomWidth: 0.5,
				borderBottomColor: "#888888",
				paddingBottom: metrics.gapY(1.7),
				...startPadding(headingInset),
				textAlign: r.sectionHeadingTextAlign,
			},
		});
		const letterhead = {
			header: {
				position: "relative",
				flexDirection: r.row,
				alignItems: "flex-start",
				columnGap: metrics.columnGap,
				paddingTop: metrics.gapY(2),
				...headerInset,
			},
			picture: base.picture,
			title: { flex: 1, rowGap: metrics.gapY(1.6) },
			identity: { ...r.headerIdentity, rowGap: metrics.gapY(0.5) },
			name: {
				color: primary,
				fontSize: metadata.typography.heading.fontSize * (18 / 11),
				lineHeight: headerNameLineHeight,
				textTransform: "uppercase",
			},
			headline: { fontSize: metadata.typography.body.fontSize * 1.4, fontWeight: 700 },
			contactList: {
				flexDirection: r.row,
				flexWrap: "wrap",
				columnGap: metrics.gapX(3.2),
				rowGap: metrics.gapY(0.75),
			},
			contactItem: { flexDirection: r.row, alignItems: "center", columnGap: metrics.gapX(0.65) },
		} satisfies Record<string, Style>;

		return {
			colors,
			styles: {
				...styles,
				letterhead,
				icon: createIconSlot({ metadata, accentFor }),
				contactIcon: {
					display: metadata.page.hideIcons ? ("none" as const) : ("flex" as const),
					color: primary,
					opacity: 0.8544,
					weight: "fill" as const,
					size: metadata.typography.body.fontSize * 1.3,
					paths: espeonContactIcons,
				},
				sectionHeadingIcon: {
					size: headingMarkerSize,
					color: primary,
					weight: "fill" as const,
				},
				sectionItemMarker: {
					size: markerSize,
					color: markerColor,
					weight: "fill" as const,
					style: {
						position: "absolute",
						top: (metadata.typography.body.fontSize * metadata.typography.body.lineHeight - markerSize) / 2,
						...r.anchorToStart(),
					} satisfies Style,
				},
			},
		};
	}, [metadata, r, foreground, background, primary, metrics, base]);
}
