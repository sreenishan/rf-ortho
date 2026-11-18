import { describe, expect, it } from "vitest";
import { applySpokenPunctuation as p, joinDictation as join } from "@/lib/dictation/punctuate";

describe("spoken punctuation", () => {
  it("turns English punctuation words into marks and capitalises sentences", () => {
    expect(p("pain reduced full stop swelling present comma no warmth", "en-IN")).toBe("Pain reduced. Swelling present, no warmth");
    expect(p("plan colon physio new line review in two weeks period", "en-IN")).toBe("Plan: physio\nReview in two weeks.");
    expect(p("is it better question mark", "en-IN")).toBe("Is it better?");
    expect(p("findings new paragraph medial meniscus tear", "en-IN")).toBe("Findings\n\nMedial meniscus tear");
  });

  it("keeps numbers and ranges intact", () => {
    expect(p("flexion 0 dash 110 degrees full stop", "en-IN")).toBe("Flexion 0-110 degrees.");
    expect(p("dose 1 slash 2 tablet", "en-IN")).toBe("Dose 1/2 tablet");
  });

  it("handles Hindi danda and new lines", () => {
    expect(p("दर्द कम है पूर्ण विराम सूजन नहीं है", "hi-IN")).toBe("दर्द कम है। सूजन नहीं है");
    expect(p("व्यायाम करें नई लाइन दो हफ़्ते बाद दिखाएँ", "hi-IN")).toBe("व्यायाम करें\nदो हफ़्ते बाद दिखाएँ");
  });

  it("joins chunks to existing text", () => {
    expect(join("", "knee better")).toBe("Knee better");
    expect(join("Knee better.", "swelling settled")).toBe("Knee better. Swelling settled");
    expect(join("Knee better", "no effusion")).toBe("Knee better no effusion");
    expect(join("Knee better", ", no effusion")).toBe("Knee better, no effusion");
    expect(join("Line one\n", "line two")).toBe("Line one\nline two");
    expect(join("Text", "")).toBe("Text");
  });
});
