import './phone-app-preview.css';

export default function PhoneAppPreview({ title, src, changeHref, changeLabel }: {
  title: string; src: string; changeHref: string; changeLabel: string;
}) {
  return <main className="phone-preview-stage">
    <header className="phone-preview-toolbar">
      <a href={changeHref}>{changeLabel}</a>
      <div><h1>{title}</h1><span>Echtdaten · nur ansehen</span></div>
      <a href="/">Zur Verwaltung</a>
    </header>
    <div className="phone-preview-device">
      <iframe title={`${title} im Handyformat`} src={src} className="phone-preview-screen" />
    </div>
  </main>;
}
