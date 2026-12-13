# Anek, self-hosted

Anek Devanagari by Ek Type (© 2021 The Anek Project Authors, https://github.com/EkType/Anek), SIL Open Font License 1.1; see `OFL.txt`. Downloaded unchanged from Google Fonts (version 17) on 13 December 2026:

- `anek-latin.woff2`: Latin, weight 400–800, width 75–125%.
- `anek-rupee.woff2`: only the rupee sign (₹), same axes, so an amount does not load the Devanagari file.
- `anek-devanagari.woff2`: Devanagari, weight 400–800, one width. The browser fetches it only when Hindi is on screen.

The content security policy allows fonts from this site only, so nothing is fetched from Google when the app runs. `styles.css` names them `Anek` and `Anek Hindi`. Browsers keep these files for a year (`vercel.json`), so give a changed font a new file name.
