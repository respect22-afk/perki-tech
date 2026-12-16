// Build only the decorative layers requested by each page template.
function pair(section) {
  const left = section === 'cost';
  return `<div class="metal-field diagonal-pair ${left ? 'left' : 'right'} ${section}-pair" aria-hidden="true"><div class="metal-drift" data-direction="${left ? -1 : 1}"><svg viewBox="0 0 760 760" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" focusable="false"><defs>
<linearGradient id="${section}-pair-aqua" x1="0" y1="0" x2="1" y2=".8"><stop offset="0" stop-color="#0c333a"/><stop offset=".22" stop-color="#176974"/><stop offset=".39" stop-color="#52b4b8"/><stop offset=".49" stop-color="#b9eeee"/><stop offset=".53" stop-color="#72d0d1"/><stop offset=".68" stop-color="#22747c"/><stop offset=".84" stop-color="#0e444c"/><stop offset="1" stop-color="#70c8cb"/></linearGradient>
<linearGradient id="${section}-pair-copper" x1="0" x2="1"><stop offset="0" stop-color="#3a2017"/><stop offset=".35" stop-color="#c27a49"/><stop offset=".5" stop-color="#ffe0bd"/><stop offset=".72" stop-color="#ae6638"/><stop offset="1" stop-color="#49281c"/></linearGradient>
<linearGradient id="${section}-pair-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="black"/><stop offset=".13" stop-color="white"/><stop offset=".84" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
<mask id="${section}-pair-mask" maskUnits="userSpaceOnUse" x="-160" y="-120" width="1080" height="240"><rect x="-160" y="-120" width="1080" height="240" fill="url(#${section}-pair-fade)"/></mask>
</defs><g transform="translate(380 380) rotate(${left ? 45 : -45}) translate(-380 -32)" mask="url(#${section}-pair-mask)" opacity=".88"><path d="M-150 3 C85 -18 220 -48 395 -30 S680 30 910 -8 C690 69 545 55 394 36 S95 10 -150 3Z" fill="url(#${section}-pair-aqua)"/><path d="M-150 3 C85 -18 220 -48 395 -30 S680 30 910 -8" fill="none" stroke="url(#${section}-pair-copper)" stroke-width="2.3"/><path d="M-150 3 C95 10 243 17 394 36 S690 69 910 -8" fill="none" stroke="#9bd5d8" stroke-opacity=".40" stroke-width=".8"/></g><g transform="translate(${left ? 305 : 455} 380) rotate(${left ? 50 : -50}) translate(-380 64)" mask="url(#${section}-pair-mask)" opacity=".66"><path d="M-150 0 C100 -17 240 -28 395 -9 S700 27 910 0 C690 40 540 36 395 14 S100 -2 -150 0Z" fill="url(#${section}-pair-aqua)"/><path d="M-150 0 C100 -17 240 -28 395 -9 S700 27 910 0" fill="none" stroke="url(#${section}-pair-copper)" stroke-width="1.7"/></g></svg></div></div>`;
}

function arrow(down) {
  const path = down ? 'M10 3v14m-6-6 6 6 6-6' : 'M4 16 16 4M5 4h11v11';
  return `<svg class="direction-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
}

export function decorate(html) {
  return html
    .replace(/{{PAIR:(hero|process|cost|about)}}/g, (_, section) => pair(section))
    .replaceAll('{{ARROW}}', arrow(false))
    .replaceAll('{{DOWN}}', arrow(true));
}
