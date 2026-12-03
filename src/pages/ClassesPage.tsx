import { PageHeader } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { DailyClassesCard } from './DailyClassesCard';
import './pages.css';

/**
 * Live classes. Batch, link and class are separate: each class has a name, a batch, week days, a time
 * (Italy time) and its own link. No dates: it repeats every week on those days.
 */
export function ClassesPage() {
  const { can } = useAuth();
  return (
    <div className="page">
      <PageHeader
        title="Live Classes"
        subtitle="Add a class once (batch + days + time + link). Only that batch's students see it, get its reminder and can join."
      />
      <DailyClassesCard canEdit={can('classes', 'Full')} />
    </div>
  );
}
