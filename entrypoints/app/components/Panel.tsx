import type { ReactNode } from 'react';

type PanelProps = {
  title: string;
  badge?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

export function Panel({ title, badge, actions, children, footer }: PanelProps) {
  return <section className="panel">
    <div className="panel-head">
      <span className="panel-title">{title}</span>
      {badge && <span className="panel-badge">{badge}</span>}
      <div className="panel-actions">{actions}</div>
    </div>
    <div className="panel-body">{children}</div>
    {footer && <div className="panel-foot">{footer}</div>}
  </section>;
}
