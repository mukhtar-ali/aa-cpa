import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../../primitives/Button';
import { QuoteDialog, type QuoteDialogProps } from './QuoteDialog';

const meta: Meta<typeof QuoteDialog> = {
  title: 'Sections/QuoteDialog',
  component: QuoteDialog,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof QuoteDialog>;

function Demo(props: Omit<QuoteDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <div className="p-8">
      <Button onClick={() => setOpen(true)}>{props.title}</Button>
      <QuoteDialog {...props} open={open} onOpenChange={setOpen} />
    </div>
  );
}

const send = () => new Promise<void>((resolve) => setTimeout(resolve, 600));

export const Arabic: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <Demo
        title="اطلب عرض سعر"
        description="اختر الخدمة واترك بياناتك، وسنتواصل معك خلال يوم عمل."
        closeLabel="إغلاق"
        services={[{ value: '1', label: 'المراجعة الخارجية' }, { value: '2', label: 'الزكاة والضريبة' }]}
        onSubmit={send}
        labels={{ name: 'الاسم الكامل', mobile: 'رقم الجوال', email: 'البريد الإلكتروني', company: 'اسم المنشأة', service: 'الخدمة المطلوبة', servicePlaceholder: 'اختر الخدمة', message: 'تفاصيل إضافية', consent: 'أوافق على معالجة بياناتي وفق سياسة الخصوصية', submit: 'إرسال الطلب', required: 'هذا الحقل مطلوب', invalidMobile: 'أدخل رقم جوال سعودي صحيح', invalidEmail: 'أدخل بريدًا إلكترونيًا صحيحًا', summaryTitle: 'يرجى تصحيح الحقول التالية', success: 'شكرًا لك، تم استلام طلبك.', failure: 'تعذّر الإرسال، حاول مرة أخرى.' }}
      />
    </div>
  ),
};

export const English: Story = {
  render: () => (
    <Demo
      title="Request a quote"
      description="Choose a service and leave your details. We reply within one business day."
      closeLabel="Close"
      services={[{ value: '1', label: 'External audit' }, { value: '2', label: 'Zakat and tax' }]}
      defaultService="2"
      onSubmit={send}
      labels={{ name: 'Full name', mobile: 'Mobile number', email: 'Email', company: 'Company', service: 'Service', servicePlaceholder: 'Choose a service', message: 'More details', consent: 'I agree to my data being processed under the privacy policy', submit: 'Send request', required: 'This field is required', invalidMobile: 'Enter a valid Saudi mobile number', invalidEmail: 'Enter a valid email address', summaryTitle: 'Please correct the following fields', success: 'Thank you, we received your request.', failure: 'We could not send this. Please try again.' }}
    />
  ),
};
