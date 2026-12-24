import type { EventType } from '@app/shared';
import { Box, Button, Container, Group, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchSlots, slotsQueryKey } from '../api/slots.ts';
import { BookingSteps } from '../components/BookingSteps.tsx';
import { EventTypeChoice } from '../components/EventTypeChoice.tsx';
import { LoadingError } from '../components/LoadingError.tsx';
import { LoadingStatus } from '../components/LoadingStatus.tsx';
import { OwnerTimeLabel } from '../components/OwnerTimeLabel.tsx';

function BookingContent({ eventTypeId }: { eventTypeId: string }) {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: [...slotsQueryKey, eventTypeId],
    queryFn: () => fetchSlots(eventTypeId),
    retry: false,
    networkMode: 'always',
  });

  if (isPending) return <LoadingStatus label="Загружаем слоты…" />;

  return (
    <>
      {isError && (
        <LoadingError
          title={data ? 'Не удалось обновить слоты' : 'Не удалось загрузить слоты'}
          description={data && 'Часть слотов могли уже занять.'}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      )}
      {data && <BookingSteps eventTypeId={eventTypeId} slotList={data} />}
    </>
  );
}

export function BookingPage() {
  const [eventType, setEventType] = useState<EventType | null>(null);

  return (
    <Container size="lg" py="xl">
      <Title order={1}>Запись на звонок</Title>
      <Box mb="xl">
        <OwnerTimeLabel />
      </Box>
      {eventType ? (
        <>
          <Group mb="lg">
            <Text>
              Тип встречи: <strong>{eventType.name}</strong>
            </Text>
            <Button variant="default" size="xs" onClick={() => setEventType(null)}>
              Изменить тип
            </Button>
          </Group>
          <BookingContent eventTypeId={eventType.id} />
        </>
      ) : (
        <EventTypeChoice onChoose={setEventType} />
      )}
    </Container>
  );
}
