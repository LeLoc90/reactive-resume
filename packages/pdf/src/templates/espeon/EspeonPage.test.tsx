import { describe, expect, it } from "vite-plus/test";
import * as forme from "@formepdf/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { applyNewResumeTemplate } from "@reactive-resume/schema/resume/template-defaults";
import { renderResume } from "../../forme/render";
import { renderResumeWebPage } from "../../html/web-page";

function makeResume() {
	const data = structuredClone(sampleResumeData);
	applyNewResumeTemplate(data, "espeon");
	data.sections.experience.items = data.sections.experience.items.slice(0, 1);
	data.sections.education.items = data.sections.education.items.slice(0, 1);
	data.sections.skills.items = data.sections.skills.items.slice(0, 2);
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
	it("prints an uppercase letterhead and starts Projects on the next PDF page", async () => {
		const data = makeResume();
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			expect(document.numPages).toBe(2);
			const pageText = async (page: number) => {
				const content = await (await document.getPage(page)).getTextContent();
				return content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
			};
			const [first, second] = await Promise.all([pageText(1), pageText(2)]);

			expect(first).toContain(data.basics.name.toUpperCase());
			expect(first).toContain(data.sections.experience.items[0]?.company);
			expect(second).toContain(data.sections.projects.items[0]?.name);
			expect(second).not.toContain(data.basics.name.toUpperCase());
		} finally {
			await task.destroy();
		}
	});

	it("omits a blank projects page without changing the editable layout", async () => {
		const data = makeResume();
		data.sections.projects.items = [];
		const { layout } = await renderResume(forme, { data, template: data.metadata.template });

		expect(layout.pages).toHaveLength(1);
		expect(data.metadata.layout.pages[1]?.main).toEqual(["projects"]);
	});

	it("keeps contact and projects in the single public web page", async () => {
		const data = makeResume();
		const { html } = await renderResumeWebPage({ data });

		expect(html).toContain("mailto:");
		expect(html).toContain(data.sections.projects.items[0]?.name);
		expect(html).toContain('data-region="header"');
	});
});
