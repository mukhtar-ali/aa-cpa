import { pickText, tr } from '@/i18n/tr'
import { ArticleCategoryFormSchema } from '@repo/shared'
import { ResourceManager } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { articleCategoryFields } from '@/features/content/fields'
import {
  createAdminArticleCategory,
  deleteAdminArticleCategory,
  getAdminArticleCategories,
  updateAdminArticleCategory,
} from '@/lib/reference-api'

export function ArticleCategories() {
  return (
    <PageShell title={tr('Article categories')} description={tr('The groups articles are filtered by.')}>
      <div className='max-w-3xl'>
        <ResourceManager
          noun='category'
          area='news'
          queryKey='admin-article-categories'
          fields={articleCategoryFields}
          schema={ArticleCategoryFormSchema}
          list={getAdminArticleCategories}
          create={createAdminArticleCategory}
          update={updateAdminArticleCategory}
          remove={deleteAdminArticleCategory}
          itemTitle={(category) => pickText(category.name)}
          itemDetail={(category) => category.slug}
        />
      </div>
    </PageShell>
  )
}

export { ArticleCategories as ArticleCategoriesFeature }
