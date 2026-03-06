'use client';

import { useRouter } from 'next/navigation';
import AddSetForm from './AddSetForm';

export default function AddSetClient({ defaultExerciseName }: { defaultExerciseName?: string }) {
  const router = useRouter();

  return (
    <div className="card">
      <AddSetForm
        defaultExerciseName={defaultExerciseName}
        onAdded={() => {
          router.refresh();
        }}
      />
      {defaultExerciseName ? (
        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>
          Tip: this form is pre-filled for <b>{defaultExerciseName}</b>.
        </div>
      ) : null}
    </div>
  );
}
