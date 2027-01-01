import { paths } from "./brand.mjs";
export const finderArt = `<svg class="finderArt" viewBox="0 0 300 216" fill="none" aria-hidden="true">
<defs>
<linearGradient id="stripe"><stop stop-color="var(--phase)" stop-opacity="0"/><stop offset=".24" stop-color="var(--phase)"/><stop offset=".76" stop-color="var(--phase)"/><stop offset="1" stop-color="var(--phase)" stop-opacity="0"/></linearGradient>
<linearGradient id="light" x2="0" y2="1"><stop stop-color="var(--phase)" stop-opacity="0"/><stop offset="1" stop-color="var(--phase)" stop-opacity=".24"/></linearGradient>
</defs>
<g stroke="#a2d662" stroke-linecap="round" stroke-width="4">
<path d="M66 58V38Q66 24 80 24H100M200 24H220Q234 24 234 38V58M66 158V178Q66 192 80 192H100M200 192H220Q234 192 234 178V158"/>
</g>
<g transform="translate(80 45) scale(2.94)">${paths}</g>
<g class="beam"><path d="M67 64H233V120H67Z" fill="url(#light)"/><path d="M28 120H272" stroke="url(#stripe)" stroke-width="2.5"/>
</g></svg>`;
