import type { Meta, StoryObj } from '@storybook/react-vite';
import { ApplicationFormLayout } from './ApplicationFormLayout';

const meta: Meta<typeof ApplicationFormLayout> = {
  title: 'Sections/ApplicationFormLayout',
  component: ApplicationFormLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen', design: { type: 'figma', url: 'https://www.figma.com/design/1jzfujyx2OJ6EKDRD2X6Xm/AA-CPA?node-id=514-3194' } },
};
export default meta;
type Story = StoryObj<typeof ApplicationFormLayout>;

const arLabels = { name: 'الاسم', mobile: 'رقم الجوال', email: 'البريد الإلكتروني', coverLetter: 'نبذة عنك', cv: 'السيرة الذاتية', consent: 'أوافق على سياسة الخصوصية', submit: 'إرسال الطلب', required: 'هذا الحقل مطلوب', invalidMobile: 'رقم جوال غير صالح', invalidEmail: 'بريد إلكتروني غير صالح', summaryTitle: 'يرجى تصحيح الحقول التالية', success: 'وصلنا طلبك.', failure: 'تعذر الإرسال.', uploading: 'جارٍ رفع الملف… {percent}%' };
const arUploadMessages = { prompt: 'اسحب الملف هنا أو', promptAction: 'تصفّح', hint: 'PDF أو Word حتى 5 ميجابايت', uploaded: (f: File) => `تم إرفاق ${f.name}`, remove: 'إزالة', tooLarge: (f: File) => `${f.name} كبير جدًا`, wrongType: (f: File) => `${f.name} نوع غير مدعوم` };

export const Arabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar" className="mx-auto max-w-285 p-8">
      <ApplicationFormLayout
        title="قدّم على الوظيفة"
        locale="ar"
        onSubmit={async () => {}}
        labels={arLabels}
        uploadMessages={arUploadMessages}
      />
    </div>
  ),
};

export const UploadingArabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar" className="mx-auto max-w-285 p-8">
      <ApplicationFormLayout
        title="قدّم على الوظيفة"
        locale="ar"
        uploadProgress={60}
        onSubmit={async () => {}}
        labels={arLabels}
        uploadMessages={arUploadMessages}
      />
    </div>
  ),
};

export const UploadingEnglish: Story = {
  render: () => (
    <div dir="ltr" lang="en" className="mx-auto max-w-285 p-8">
      <ApplicationFormLayout
        title="Apply for this job"
        locale="en"
        uploadProgress={60}
        onSubmit={async () => {}}
        labels={{ name: 'Full name', mobile: 'Mobile number', email: 'Email', coverLetter: 'Cover letter', cv: 'CV', consent: 'I agree to the privacy policy', submit: 'Send application', required: 'Required', invalidMobile: 'Invalid mobile', invalidEmail: 'Invalid email', summaryTitle: 'Please fix', success: 'Application received.', failure: 'Could not send.', uploading: 'Uploading… {percent}%' }}
        uploadMessages={{ prompt: 'Drag your CV here or', promptAction: 'browse', hint: 'PDF or DOCX, up to 5 MB', uploaded: (f) => `${f.name} attached`, remove: 'Remove', tooLarge: (f) => `${f.name} too large`, wrongType: (f) => `${f.name} unsupported` }}
      />
    </div>
  ),
};
