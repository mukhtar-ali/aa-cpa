import { AuthorFormSchema } from '@repo/shared'
import { ResourceManager } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { authorFields } from '@/features/content/fields'
import { createAdminAuthor, deleteAdminAuthor, getAdminAuthors, updateAdminAuthor } from '@/lib/reference-api'

export function Authors() {
  return (
    <PageShell title='Authors' description='People who sign articles.'>
      <div className='max-w-3xl'>
        <ResourceManager
          noun='author'
          area='news'
          queryKey='admin-authors'
          fields={authorFields}
          schema={AuthorFormSchema}
          list={getAdminAuthors}
          create={createAdminAuthor}
          update={updateAdminAuthor}
          remove={deleteAdminAuthor}
          itemTitle={(author) => author.name?.ar || author.name?.en}
          itemDetail={(author) => author.role?.ar || author.role?.en || ''}
        />
      </div>
    </PageShell>
  )
}

export { Authors as AuthorsFeature }
