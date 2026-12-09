import type { Style } from "../../forme/style-types";
import type { StyleInput } from "./styles";
import { richTextMarkClassName } from "./rich-text-html";
import { safeTextStyle } from "./safe-text-style";
import { mergeStyles } from "./styles";

type RichTextProseSpacing = {
	paragraph: Style;
	listItem: Style;
};

type CreateRichTextStylesheetOptions = {
	boldStyle?: StyleInput;
	hideLinkUnderline?: boolean;
	linkStyle?: StyleInput;
	richParagraphStyle?: StyleInput;
	richHeadingStyle?: StyleInput;
	richParagraphRuleStyle?: StyleInput;
	richListRuleStyle?: StyleInput;
	richBoldRuleStyle?: StyleInput;
	richLinkRuleStyle?: StyleInput;
	richMarkRuleStyle?: StyleInput;
	proseSpacing?: RichTextProseSpacing;
};

const richMarkStyle = {
	backgroundColor: "#ffff00",
} satisfies Style;

const headingTags = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const emptyProseSpacing: RichTextProseSpacing = {
	paragraph: {},
	listItem: {},
};

export const createRichTextStylesheet = ({
	boldStyle,
	hideLinkUnderline,
	linkStyle,
	richParagraphStyle,
	richHeadingStyle,
	richParagraphRuleStyle,
	richListRuleStyle,
	richBoldRuleStyle,
	richLinkRuleStyle,
	richMarkRuleStyle,
	proseSpacing = emptyProseSpacing,
}: CreateRichTextStylesheetOptions = {}) => ({
	b: mergeStyles(boldStyle, richBoldRuleStyle, safeTextStyle),
	strong: mergeStyles(boldStyle, richBoldRuleStyle, safeTextStyle),
	ul: mergeStyles(richListRuleStyle),
	ol: mergeStyles(richListRuleStyle),
	li: mergeStyles(proseSpacing.listItem),
	[`.${richTextMarkClassName}`]: mergeStyles(richMarkStyle, richMarkRuleStyle, safeTextStyle),
	p: mergeStyles(richParagraphStyle, richParagraphRuleStyle, safeTextStyle, proseSpacing.paragraph),
	a: mergeStyles(linkStyle, richLinkRuleStyle, safeTextStyle, {
		textDecoration: hideLinkUnderline ? "none" : "underline",
	}),
	// Only a template that styles headings adds rules for them, so the others keep the tag's plain bold.
	...(richHeadingStyle === undefined
		? {}
		: Object.fromEntries(
				headingTags.map((tag) => [tag, mergeStyles({ fontWeight: "bold" }, richHeadingStyle, safeTextStyle)]),
			)),
});
