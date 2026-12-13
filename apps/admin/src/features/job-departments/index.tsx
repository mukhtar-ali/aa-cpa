import { pickText, tr } from '@/i18n/tr'
import { JobDepartmentFormSchema } from '@repo/shared'
import { ResourceManager } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { jobDepartmentFields } from '@/features/content/fields'
import {
  createAdminJobDepartment,
  deleteAdminJobDepartment,
  getAdminJobDepartments,
  updateAdminJobDepartment,
} from '@/lib/reference-api'

export function JobDepartments() {
  return (
    <PageShell title={tr('Job departments')} description={tr('The teams job openings belong to.')}>
      <div className='max-w-3xl'>
        <ResourceManager
          noun='department'
          area='careers'
          queryKey='admin-job-departments'
          fields={jobDepartmentFields}
          schema={JobDepartmentFormSchema}
          list={getAdminJobDepartments}
          create={createAdminJobDepartment}
          update={updateAdminJobDepartment}
          remove={deleteAdminJobDepartment}
          itemTitle={(department) => pickText(department.name)}
          itemDetail={(department) => department.slug}
        />
      </div>
    </PageShell>
  )
}

export { JobDepartments as JobDepartmentsFeature }
