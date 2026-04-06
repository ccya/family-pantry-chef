import { Clock, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';
import { useIngredients } from '../hooks/useIngredients';

export function ActivityLogPanel() {
    const { activityLogs } = useIngredients();

    const getActionIcon = (action: string) => {
        switch (action) {
            case 'add': return <CheckCircle2 size={16} className="text-success" />;
            case 'consume': return <AlertTriangle size={16} className="text-warning" />;
            case 'update': return <RotateCcw size={16} className="text-primary" />;
            default: return <Clock size={16} className="text-muted" />;
        }
    };

    const getActionLabel = (action: string) => {
        switch (action) {
            case 'add': return '新增';
            case 'consume': return '消耗';
            case 'update': return '更新';
            default: return '操作';
        }
    };

    const formatTime = (ts: number) => {
        const d = new Date(ts);
        return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    };

    return (
        <div className="activity-log-panel glass-panel mt-lg animate-fade-in" style={{ animationDelay: '0.3s' }}>
            <div className="panel-header mb-md flex-row justify-between align-center">
                <h3><Clock className="text-muted mr-sm" size={20} style={{ display: 'inline-block', verticalAlign: 'middle' }} /> 近期动态</h3>
                <span className="badge badge-secondary">{activityLogs.length} 条记录</span>
            </div>

            {activityLogs.length === 0 ? (
                <div className="empty-state text-center text-muted mt-md">
                    尚无活动记录。
                </div>
            ) : (
                <div className="log-list flex-col gap-sm" style={{ maxHeight: '300px', overflowY: 'auto', paddingRight: '5px' }}>
                    {activityLogs.map((log) => (
                        <div key={log.id} className="log-item flex-row gap-sm p-sm align-start border-b" style={{ borderColor: 'var(--color-border)' }}>
                            <div className="log-icon mt-xs">
                                {getActionIcon(log.action)}
                            </div>
                            <div className="log-content flex-1">
                                <div className="flex-row justify-between align-center mb-xs">
                                    <span className="log-action" style={{ fontSize: '0.85rem', fontWeight: 600 }}>{getActionLabel(log.action)}</span>
                                    <span className="log-time text-muted" style={{ fontSize: '0.75rem' }}>{formatTime(log.timestamp)}</span>
                                </div>
                                <p className="log-details m-0" style={{ fontSize: '0.9rem', color: 'var(--color-text)' }}>
                                    {log.details}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
