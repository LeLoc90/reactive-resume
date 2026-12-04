import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import { useMemo } from "react";
import { Page, StyleSheet, Svg, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import { TemplateProvider } from "../shared/context";
import { filterSections } from "../shared/filtering";
import { SemanticRegionView } from "../shared/primitives";
import { Section } from "../shared/sections";
import { composeStyles, headerNameLineHeight } from "../shared/styles";
import { createIconSlot, TemplateHeader, useTemplateBase } from "../shared/template-base";

const startCorner = { position: "absolute", left: 0, top: 0, width: 184, height: 150 } satisfies Style;
const endCorner = { position: "absolute", right: 0, top: 0, width: 23, height: 141 } satisfies Style;
const letterheadRule = '<path fill="none" stroke="#D2D2D2" stroke-width="2" d="M79 148H37V20h145v6"/>';
const markerColor = "#666666";
// PDF coordinates are in points. At 96 dpi, 8 px is 6 pt and 32 px is 24 pt.
const sectionInset = 6;
const headerSectionGap = 24;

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
		<Page {...pageProps} size={size ?? pageSize} style={composeStyles(styles.page, pageMinHeightStyle, style)}>
			<TemplateProvider pageNodeKey={pageNodeKey} styles={styles} colors={colors}>
				<View fixed style={startCorner}>
					<Svg
						width={startCorner.width}
						height={startCorner.height}
						viewBox="0 0 184 150"
						content={`${showHeader ? letterheadRule : ""}<path fill="${colors.primary}" d="M0 0h38v38ZM21 31l24 25H21Z"/>`}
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
		const accentFor = () => primary;
		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				paddingHorizontal: metrics.page.paddingHorizontal,
				paddingVertical: metrics.page.paddingVertical,
				rowGap: sectionGap,
			},
			sectionGroup: { rowGap: sectionGap },
			summaryInset: startPadding(inset - sectionInset),
			afterLetterhead: { marginBottom: Math.max(0, headerSectionGap - sectionGap) },
			section: { rowGap: metrics.gapY(1.75) },
			sectionItems: startPadding(sectionInset),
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
				...startPadding(sectionInset),
				textAlign: r.sectionHeadingTextAlign,
			},
		});
		const letterhead = {
			header: {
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
				fontSize: metadata.typography.heading.fontSize * 2,
				lineHeight: headerNameLineHeight,
				textTransform: "uppercase",
			},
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
				contactIcon: createIconSlot({ metadata, accentFor, weight: "fill" }),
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
