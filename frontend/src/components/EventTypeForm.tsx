import { Alert, Button, NativeSelect, Stack, Textarea, TextInput } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createEventType, EventTypeIdTakenError, eventTypesQueryKey } from '../api/eventTypes.ts';
import { DURATIONS, useEventTypeForm } from '../eventTypeForm.ts';
import { useOwnerRequest } from '../useOwnerRequest.ts';
import { Panel } from './Panel.tsx';

export function EventTypeForm() {
  const form = useEventTypeForm();
  const queryClient = useQueryClient();
  const runOwnerRequest = useOwnerRequest();
  const { mutate, isPending, isError, error } = useMutation({
    mutationFn: (request: Parameters<typeof createEventType>[0]) =>
      runOwnerRequest(() => createEventType(request)),
    networkMode: 'always',
    onSuccess: () => {
      form.reset();
      void queryClient.invalidateQueries({ queryKey: eventTypesQueryKey });
    },
    onError: (failure) => {
      if (failure instanceof EventTypeIdTakenError) {
        form.setFieldError('id', 'Такой идентификатор уже есть, выберите другой');
      }
    },
  });

  return (
    <Panel title="Новый тип встречи">
      <form noValidate onSubmit={form.onSubmit((request) => mutate(request))}>
        <Stack>
          <TextInput
            label="Идентификатор"
            placeholder="consultation"
            required
            disabled={isPending}
            {...form.getInputProps('id')}
          />
          <TextInput
            label="Название"
            required
            disabled={isPending}
            {...form.getInputProps('name')}
          />
          <Textarea
            label="Описание"
            required
            rows={3}
            disabled={isPending}
            {...form.getInputProps('description')}
          />
          <NativeSelect
            label="Длительность"
            required
            disabled={isPending}
            data={DURATIONS.map((minutes) => ({ value: String(minutes), label: `${minutes} мин` }))}
            {...form.getInputProps('durationMinutes')}
          />
          {isError && !(error instanceof EventTypeIdTakenError) && (
            <Alert color="red" title="Не удалось создать тип встречи">
              Сервер не ответил или вернул ошибку. Попробуйте ещё раз.
            </Alert>
          )}
          <Button type="submit" loading={isPending}>
            Создать тип встречи
          </Button>
        </Stack>
      </form>
    </Panel>
  );
}
