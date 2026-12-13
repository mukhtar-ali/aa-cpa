import { tr } from '@/i18n/tr'
import { DEFAULT_ESTIMATOR_CONFIG, EstimatorConfigSchema } from '@repo/shared'
import { SectionEditor, type FormValue } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { estimatorFields } from './fields'

export function EstimatorAdmin() {
  return (
    <PageShell title={tr('Fee estimator')} description={tr('Questions, prices and approval of the public fee estimate.')}>
      <div className='max-w-3xl' data-testid='estimator-feature'>
        <SectionEditor
          type='estimator-config'
          fields={estimatorFields}
          schema={EstimatorConfigSchema}
          initial={DEFAULT_ESTIMATOR_CONFIG as unknown as FormValue}
        />
      </div>
    </PageShell>
  )
}
