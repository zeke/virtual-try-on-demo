export function Footer() {
  return (
    <footer className="appFooter">
      <div className="footerLinks">
        <a
          href="https://github.com/harshil1712/virtual-try-on-demo"
          target="_blank"
          rel="noopener noreferrer"
          className="footerLink"
        >
          GitHub
        </a>
        <span className="footerDivider">•</span>
        <a
          href="https://workers.cloudflare.com"
          target="_blank"
          rel="noopener noreferrer"
          className="footerLink"
        >
          Cloudflare Workers
        </a>
        <span className="footerDivider">•</span>
        <a
          href="https://replicate.com"
          target="_blank"
          rel="noopener noreferrer"
          className="footerLink"
        >
          Replicate
        </a>
      </div>
    </footer>
  );
}
