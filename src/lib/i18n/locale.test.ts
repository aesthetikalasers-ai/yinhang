import { describe, expect, it } from "vitest";
import { defaultLocale, en, locales } from "./messages/en";
import { ja } from "./messages/ja";
import { zh } from "./messages/zh";
import { es } from "./messages/es";
import { resolveLocale, translatorFor } from "./index";
import { clientFor } from "./client-copy";
import { overviewFor } from "./overview-copy";
import { profileFor } from "./profile-copy";
import { segmentLabel } from "./segment";
import { languageName } from "./language-name";

describe("locale resolution", () => {
  it("defaults to English when no choice has been stored", () => {
    expect(defaultLocale).toBe("en");
    expect(resolveLocale(undefined)).toBe("en");
    expect(resolveLocale("")).toBe("en");
  });

  it("keeps a supported locale and rejects anything else", () => {
    expect(resolveLocale("zh")).toBe("zh");
    expect(resolveLocale("ja")).toBe("ja");
    expect(resolveLocale("es")).toBe("es");
    expect(resolveLocale("fr")).toBe("en");
    expect(resolveLocale("EN")).toBe("en");
  });
});

describe("dictionary completeness", () => {
  const expected = Object.keys(en).sort();
  const dictionaries = { zh, ja, es };

  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    it(`${locale} defines every English key`, () => {
      expect(Object.keys(dictionary).sort()).toEqual(expected);
    });
  }
});

describe("client portal copy", () => {
  for (const locale of locales) {
    it(`${locale} covers every client copy section`, () => {
      const copy = clientFor(locale);
      expect(copy.accounts.title).toBeTruthy();
      expect(copy.transactions.title).toBeTruthy();
      expect(copy.notifications.title).toBeTruthy();
      expect(copy.settings.title).toBeTruthy();
      expect(overviewFor(locale).totalWealth).toBeTruthy();
      expect(profileFor(locale).title).toBeTruthy();
    });
  }

  it("shows every language name in the current interface language", () => {
    expect(languageName("zh", "en")).toBe("Chinese (Simplified)");
    expect(languageName("ja", "en")).toBe("Japanese");
    expect(languageName("en", "en")).toBe("English");
    expect(languageName("zh", "zh")).toBe("中文（简体）");
    expect(languageName("en", "zh")).toBe("英语");
    expect(languageName("es", "ja")).toBe("スペイン語");
  });

  it("translates every service tier the operator console can set", () => {
    const zh = translatorFor("zh");
    expect(segmentLabel("Private Client", zh)).toBe("私人银行客户");
    expect(segmentLabel("Premium", zh)).toBe("优选客户");
    expect(segmentLabel("Private Wealth", zh)).toBe("私人财富");
    expect(segmentLabel("Family Office", zh)).toBe("家族办公室");
    expect(segmentLabel("Private Wealth", translatorFor("ja"))).toBe("プライベートウェルス");
    expect(segmentLabel("Family Office", translatorFor("es"))).toBe("Oficina familiar");
  });

  it("translates Japanese and Spanish rather than reusing English", () => {
    expect(clientFor("ja").accounts.title).not.toBe(clientFor("en").accounts.title);
    expect(clientFor("es").accounts.title).not.toBe(clientFor("en").accounts.title);
    expect(overviewFor("ja").totalWealth).not.toBe(overviewFor("en").totalWealth);
    expect(profileFor("es").title).not.toBe(profileFor("en").title);
  });
});
