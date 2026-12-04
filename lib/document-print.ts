/** Standalone HTML print views use the same A4 gutters as app documents.
 * The element padding is repeated at page breaks in modern print engines.
 * No record contents, originals or signed PDF bytes are changed here. */
export const documentPrintCss = `
@supports (box-decoration-break: clone) {
  @page { margin:0!important; @bottom-right{content:none!important} @bottom-left{content:none!important} }
  @media print {
    html{margin:0!important;padding:0!important}
    body{box-sizing:border-box;width:auto!important;max-width:none!important;margin:0!important;padding:20mm 20mm 20mm 25mm!important;-webkit-box-decoration-break:clone;box-decoration-break:clone}
    button,.no-print,.print-no-print{display:none!important}
  }
}
`;
