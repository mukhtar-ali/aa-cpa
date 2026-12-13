import { pickText, tr } from '@/i18n/tr'
import { AuthorFormSchema } from '@repo/shared'
import { ResourceManager } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { authorFields } from '@/features/content/fields'
import { createAdminAuthor, deleteAdminAuthor, getAdminAuthors, updateAdminAuthor } from '@/lib/reference-api'

export function Authors() {
  return (
    <PageShell title={tr('Authors')} description={tr('People who sign articles.')}>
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
          itemTitle={(author) => pickText(author.name)}
          itemDetail={(author) => pickText(author.role)}
        />
      </div>
    </PageShell>
  )
}

export { Authors as AuthorsFeature }
