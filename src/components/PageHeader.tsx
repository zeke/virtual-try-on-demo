interface PageHeaderProps {
  kicker: string
  title: string
  subtitle: string
}

export function PageHeader({ kicker, title, subtitle }: PageHeaderProps) {
  return (
    <header className="appHeader">
      <div className="appKicker">{kicker}</div>
      <div className="titleRow">
        <h1 className="appTitle">{title}</h1>
      </div>
      <p className="appSubtitle">{subtitle}</p>
    </header>
  )
}
