import { describe, expect, it } from "vite-plus/test";
import * as forme from "@formepdf/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { applyNewResumeTemplate } from "@reactive-resume/schema/resume/template-defaults";
import { PhosphorIcon } from "../../forme/icons";
import { renderResume } from "../../forme/render";
import { renderResumeWebPage } from "../../html/web-page";

function makeResume() {
	const data = structuredClone(sampleResumeData);
	applyNewResumeTemplate(data, "espeon");
	data.sections.experience.items = data.sections.experience.items.slice(0, 1);
	data.sections.education.items = data.sections.education.items.slice(0, 1);
	data.sections.skills.items = data.sections.skills.items.slice(0, 2);
	data.sections.projects.items = data.sections.projects.items.slice(0, 1);
	for (const section of [
		"volunteer",
		"publications",
		"references",
		"interests",
		"awards",
		"certifications",
		"profiles",
	] as const) {
		data.sections[section].hidden = true;
	}
	return data;
}

describe("Espeon", () => {
	it("prints the uppercase letterhead, experience, and projects together on page one", async () => {
		const data = makeResume();
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			expect(document.numPages).toBe(1);
			const content = await (await document.getPage(1)).getTextContent();
			const first = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");

			expect(first).toContain(data.basics.name.toUpperCase());
			expect(first).toContain(data.sections.experience.items[0]?.company);
			expect(first).toContain(data.sections.projects.items[0]?.name);
			expect(first).toMatch(/SKILLS.*PROJECTS.*LANGUAGES/u);
			const xPosition = (text: string) => {
				const item = content.items.find((entry) => "str" in entry && entry.str.startsWith(text));
				if (!item || !("str" in item)) throw Error(`Missing PDF text: ${text}`);
				return item.transform[4];
			};
			expect(xPosition("EXPERIENCE")).toBeCloseTo(xPosition("March 2022"), 0);
		} finally {
			await task.destroy();
		}
	});

	it("keeps an empty Projects section available in the layout editor", async () => {
		const data = makeResume();
		data.sections.projects.items = [];
		const { layout } = await renderResume(forme, { data, template: data.metadata.template });

		expect(layout.pages).toHaveLength(1);
		expect(data.metadata.layout.pages[0]?.main).toContain("projects");
	});

	it("keeps contact and projects in the single public web page", async () => {
		const data = makeResume();
		const { html } = await renderResumeWebPage({ data });

		expect(html).toContain("mailto:");
		expect(html).toContain(data.sections.projects.items[0]?.name);
		expect(html).toContain('data-region="header"');
		expect(html).toContain('stroke="#D2D2D2" stroke-width="2"');
		for (const [name, color] of [
			["envelope", "#9a173f"],
			["game-controller", "#9a173f"],
			["diamond", "#666666"],
		] as const) {
			const icon = PhosphorIcon({ name, color, weight: "fill" });
			expect(icon?.props.content).toBeTruthy();
			expect(html).toContain(icon?.props.content);
		}
	});
});
