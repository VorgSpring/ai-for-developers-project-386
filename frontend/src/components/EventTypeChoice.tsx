import type { EventType } from '@app/shared';
import { SimpleGrid, Text, Title, UnstyledButton } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { eventTypesQueryKey, fetchEventTypes } from '../api/eventTypes.ts';
import classes from './EventTypeChoice.module.css';
import { LoadingError } from './LoadingError.tsx';
import { LoadingStatus } from './LoadingStatus.tsx';

export function EventTypeChoice({ onChoose }: { onChoose: (eventType: EventType) => void }) {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: eventTypesQueryKey,
    queryFn: fetchEventTypes,
    retry: false,
    networkMode: 'always',
  });

  if (isPending) return <LoadingStatus label="Загружаем типы встреч…" />;

  return (
    <>
      {isError && (
        <LoadingError
          title={data ? 'Не удалось обновить типы встреч' : 'Не удалось загрузить типы встреч'}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      )}
      {data && (
        <section aria-label="Тип встречи">
          <Title order={2} size="h4" mb="md">
            Выберите тип встречи
          </Title>
          {data.eventTypes.length === 0 && <Text>Владелец пока не добавил типы встреч</Text>}
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {data.eventTypes.map((eventType) => (
              <UnstyledButton
                key={eventType.id}
                className={classes.option}
                onClick={() => onChoose(eventType)}
              >
                <Text fw={700}>{eventType.name}</Text>{' '}
                <Text size="sm" c="dimmed">
                  {eventType.durationMinutes} мин
                </Text>{' '}
                <Text size="sm" mt="xs" className={classes.description}>
                  {eventType.description}
                </Text>
              </UnstyledButton>
            ))}
          </SimpleGrid>
        </section>
      )}
    </>
  );
}
