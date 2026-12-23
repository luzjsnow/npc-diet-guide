import { AlertTriangle, PhoneCall } from 'lucide-react';
import type { RedFlagAlert } from '../types.ts';

interface Props {
  alerts: RedFlagAlert[];
  onOpenChecklist?: (alert: RedFlagAlert) => void;
}

/** 红旗预警置顶拦截组件：紧急项不可折叠隐藏，确保安全优先 */
export function RedFlagBanner({ alerts, onOpenChecklist }: Props) {
  if (alerts.length === 0) return null;

  return (
    <section className="redflag-stack" aria-live="polite" aria-label="临床安全警示">
      {alerts.map((alert) => {
        const isUrgent = alert.level === 'urgent';
        return (
          <div
            key={alert.id}
            className={`redflag-banner ${isUrgent ? 'urgent' : 'warning'}`}
            role="alert"
          >
            <div className="redflag-head">
              <div className="redflag-title-wrap">
                <AlertTriangle
                  size={20}
                  style={{ flexShrink: 0, marginTop: 2 }}
                  color={isUrgent ? '#B43C33' : '#946212'}
                />
                <div>
                  <h2 className="redflag-title">
                    {isUrgent ? '建议尽快就医 · ' : '营养预警 · '}
                    {alert.title}
                  </h2>
                  <p className="redflag-body">{alert.reason}</p>
                </div>
              </div>
              {onOpenChecklist && (
                <button
                  type="button"
                  className={`btn btn-sm ${isUrgent ? 'btn-urgent' : 'btn-accent'}`}
                  onClick={() => onOpenChecklist(alert)}
                  style={{ flexShrink: 0 }}
                >
                  <PhoneCall size={14} />
                  就诊沟通要点
                </button>
              )}
            </div>
            <div className="redflag-action">
              <strong>现在怎么做：</strong>
              {alert.action}
            </div>
          </div>
        );
      })}
    </section>
  );
}
