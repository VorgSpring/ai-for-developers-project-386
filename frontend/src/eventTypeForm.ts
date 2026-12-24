import { zCreateEventTypeRequest, type CreateEventTypeRequest } from '@app/shared';
import { useForm } from '@mantine/form';

const { id, name, description } = zCreateEventTypeRequest.shape;

export const DURATIONS = Array.from({ length: 16 }, (_, index) => (index + 1) * 15);

export function useEventTypeForm() {
  return useForm({
    mode: 'controlled',
    initialValues: { id: '', name: '', description: '', durationMinutes: '30' },
    validate: {
      id: (value) => {
        if (value.trim() === '') return 'Введите идентификатор';
        return id.safeParse(value.trim()).success
          ? null
          : 'До 50 символов: строчные латинские буквы, цифры и дефис между ними';
      },
      name: (value) => {
        if (value.trim() === '') return 'Введите название';
        return name.safeParse(value.trim()).success ? null : 'Не больше 100 символов';
      },
      description: (value) => {
        if (value.trim() === '') return 'Введите описание';
        return description.safeParse(value.trim()).success ? null : 'Не больше 500 символов';
      },
    },
    transformValues: (values) => ({
      id: values.id.trim(),
      name: values.name.trim(),
      description: values.description.trim(),
      durationMinutes: Number(values.durationMinutes) as CreateEventTypeRequest['durationMinutes'],
    }),
  });
}
