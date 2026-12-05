import Script from "next/script"

import {
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
  themes,
} from "@/lib/themes"

const themeIds = themes.map((theme) => theme.id)

/** Inline boot script — applies stored theme before paint to avoid a flash. */
export function ThemeScript() {
  const code = `(function(){var r=document.querySelector("[data-admin-theme-root]");if(!r)return;try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var d=${JSON.stringify(DEFAULT_THEME_ID)};var allowed=${JSON.stringify(themeIds)};var t=localStorage.getItem(k);if(allowed.indexOf(t)===-1)t=d;r.setAttribute("data-theme",t);}catch(e){r.setAttribute("data-theme",${JSON.stringify(DEFAULT_THEME_ID)});}})();`

  return (
    <Script
      id="admin-theme-init"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: code }}
    />
  )
}
