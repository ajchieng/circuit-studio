// Inter (SIL Open Font License 1.1) for PDF export. jsPDF's built-in fonts
// cannot encode characters such as Ω, so the PDF embeds this one; jsPDF keeps
// only the glyphs a drawing uses. Inlined, because the desktop app's content
// policy allows scripts from the app but no font fetches.
import regular from "@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?inline";
import semibold from "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf?inline";
import type { jsPDF } from "jspdf";

const base64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);

export function registerFonts(pdf: jsPDF) {
  pdf.addFileToVFS("Inter-Regular.ttf", base64(regular));
  pdf.addFont("Inter-Regular.ttf", "Inter", "normal");
  // References are drawn at weight 600; the PDF step marks them bold.
  pdf.addFileToVFS("Inter-SemiBold.ttf", base64(semibold));
  pdf.addFont("Inter-SemiBold.ttf", "Inter", "bold");
}
