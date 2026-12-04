import type { Template } from "../templates";
import type { ResumeData } from "./data";

/** Apply a template's initial layout and styling while creating a resume. */
export function applyNewResumeTemplate(data: ResumeData, template: Template) {
	const { metadata } = data;
	metadata.template = template;
	if (template === "espeon") {
		applyEspeonDefaults(data);
		return;
	}
	if (template !== "umbreon") return;

	metadata.layout.pages = [
		{
			fullWidth: false,
			main: ["summary", "experience", "education", "volunteer", "publications", "references"],
			sidebar: ["skills", "languages", "profiles", "certifications", "awards", "interests"],
		},
		{ fullWidth: true, main: ["projects"], sidebar: [] },
	];
	metadata.layout.sidebarWidth = 33;
	metadata.page.hideSectionIcons = false;
	metadata.design.colors.primary = "rgba(169, 21, 45, 1)";
	metadata.design.level.type = "hidden";
	metadata.typography.heading.fontFamily = "Arimo";
	metadata.typography.heading.fontWeights = ["700"];
	metadata.typography.body.fontFamily = "Arimo";
	metadata.typography.body.fontWeights = ["400", "700"];
	data.picture.borderRadius = data.picture.size / 2;
	data.summary.icon = "user-circle";
	data.sections.skills.icon = "code-block";
	data.sections.projects.icon = "folder-simple";
}

function applyEspeonDefaults(data: ResumeData) {
	const { metadata, picture, sections, summary } = data;
	metadata.layout.pages = [
		{
			fullWidth: true,
			main: [
				"summary",
				"experience",
				"education",
				"skills",
				"certifications",
				"languages",
				"awards",
				"publications",
				"volunteer",
				"profiles",
				"references",
				"interests",
			],
			sidebar: [],
		},
		{ fullWidth: true, main: ["projects"], sidebar: [] },
	];
	Object.assign(metadata.page, { marginX: 21, marginY: 20, gapY: 4, hideSectionIcons: false });
	metadata.design.colors.primary = "rgba(154, 23, 63, 1)";
	metadata.design.colors.text = "rgba(17, 24, 39, 1)";
	metadata.design.level.type = "hidden";
	metadata.design.entry = { layout: "date-column", lead: "role", accent: "none" };
	metadata.typography.heading = { fontFamily: "Nunito", fontWeights: ["800"], fontSize: 11, lineHeight: 1.25 };
	metadata.typography.body = { fontFamily: "Nunito", fontWeights: ["400", "700"], fontSize: 10, lineHeight: 1.3 };
	picture.hidden = true;
	summary.showHeading = false;
	summary.icon = "diamond";
	for (const section of Object.values(sections)) section.icon = "diamond";
	sections.skills.layout = "inline";
	sections.languages.columns = 2;
}
