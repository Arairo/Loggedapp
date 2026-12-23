"use client";
import { useSyncExternalStore } from "react";
import { THEME, type Theme } from "@/lib/theme";
import { Icon } from "./icons";

const changed = "logged-theme-changed";
const listen = (tell: () => void) => {
  const device = matchMedia("(prefers-color-scheme: dark)");
  addEventListener(changed, tell); device.addEventListener("change", tell);
  return () => { removeEventListener(changed, tell); device.removeEventListener("change", tell); };
};
const chosen = () => (document.documentElement.dataset.theme as Theme | undefined) ?? "device";
const isDark = () => chosen() === "dark" || (chosen() === "device" && matchMedia("(prefers-color-scheme: dark)").matches);

function choose(theme: Theme) {
  if (theme === "device") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  try { if (theme === "device") localStorage.removeItem(THEME); else localStorage.setItem(THEME, theme); } catch { /* storage is off, so it lasts until you leave */ }
  dispatchEvent(new Event(changed));
}

/** Switches between light and dark in one tap. */
export function ThemeButton() {
  const dark = useSyncExternalStore(listen, isDark, () => false);
  return <button type="button" className="icon" aria-label={dark ? "Use light colours" : "Use dark colours"} title={dark ? "Light" : "Dark"} onClick={() => choose(dark ? "light" : "dark")}><Icon name="theme" /></button>;
}

const choices: [Theme, string, string][] = [["device", "Same as device", "bg-linear-to-r from-[#fff] from-50% to-[#1b201e] to-50%"], ["light", "Light", "bg-[#fff]"], ["dark", "Dark", "bg-[#1b201e]"]];

/** The full choice, for the account and setup pages. */
export function ThemeChoice() {
  const theme = useSyncExternalStore(listen, chosen, () => "device" as Theme);
  return (
    <fieldset className="grid grid-cols-3 gap-2.5">
      <legend className="sr-only">Light or dark</legend>
      {choices.map(([value, name, look]) => (
        <label key={value} className="grid gap-2 rounded-button border-[1.5px] border-edge p-2 text-center text-base font-semibold leading-tight has-checked:border-mat has-checked:bg-mat-wash has-checked:ring-1 has-checked:ring-mat has-focus-visible:outline-3 has-focus-visible:outline-mat">
          <span className={`h-12 rounded-small border border-edge ${look}`} aria-hidden="true" />
          <input type="radio" name="theme" className="sr-only" checked={theme === value} onChange={() => choose(value)} />{name}
        </label>
      ))}
    </fieldset>
  );
}
