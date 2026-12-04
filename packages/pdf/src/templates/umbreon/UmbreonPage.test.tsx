import { describe, expect, it } from "vite-plus/test";
import * as forme from "@formepdf/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { applyNewResumeTemplate } from "@reactive-resume/schema/resume/template-defaults";
import { renderResume } from "../../forme/render";

const makeResume = () => {
	const data = structuredClone(sampleResumeData);
	applyNewResumeTemplate(data, "umbreon");
	data.picture.hidden = true;
	data.sections.experience.items = data.sections.experience.items.slice(0, 1);
	data.sections.education.items = data.sections.education.items.slice(0, 1);
	data.sections.skills.items = data.sections.skills.items.slice(0, 3);
	for (const section of ["volunteer", "publications", "references", "interests", "awards", "certifications"] as const) {
		data.sections[section].hidden = true;
	}
	return data;
};

describe("umbreon", () => {
	it("prints the sender and experience on page one and projects on page two", async () => {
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

			expect(first).toContain(data.basics.name);
			expect(first.replaceAll(" ", "")).toContain(data.basics.email);
			expect(first).toContain(data.sections.experience.items[0]?.company);
			expect(second).toContain(data.sections.projects.items[0]?.name);
			expect(second).not.toContain(data.basics.name);
		} finally {
			await task.destroy();
		}
	});

	it("omits the dedicated projects page when none of its entries are visible", async () => {
		const data = makeResume();
		for (const item of data.sections.projects.items) item.hidden = true;

		const { layout } = await renderResume(forme, { data, template: data.metadata.template });

		expect(layout.pages).toHaveLength(1);
	});
});
