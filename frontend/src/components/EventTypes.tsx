import { Grid, Table, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { eventTypesQueryKey, fetchEventTypes } from '../api/eventTypes.ts';
import { EventTypeForm } from './EventTypeForm.tsx';
import { LoadingError } from './LoadingError.tsx';
import { LoadingStatus } from './LoadingStatus.tsx';
import { Panel } from './Panel.tsx';

export function EventTypes() {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: eventTypesQueryKey,
    queryFn: fetchEventTypes,
    retry: false,
    networkMode: 'always',
  });

  return (
    <Grid gap="lg" mt="xl">
      <Grid.Col span={{ base: 12, md: 7 }}>
        <Panel title="Типы встреч">
          {isPending && <LoadingStatus label="Загружаем типы встреч…" />}
          {isError && (
            <LoadingError
              title={data ? 'Не удалось обновить типы встреч' : 'Не удалось загрузить типы встреч'}
              isRetrying={isFetching}
              onRetry={() => void refetch()}
            />
          )}
          {data?.eventTypes.length === 0 && <Text>Типов встреч пока нет</Text>}
          {data && data.eventTypes.length > 0 && (
            <Table.ScrollContainer minWidth={480} type="native">
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Название</Table.Th>
                    <Table.Th>Идентификатор</Table.Th>
                    <Table.Th>Длительность</Table.Th>
                    <Table.Th>Описание</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody style={{ overflowWrap: 'anywhere' }}>
                  {data.eventTypes.map(({ id, name, description, durationMinutes }) => (
                    <Table.Tr key={id}>
                      <Table.Td>{name}</Table.Td>
                      <Table.Td>{id}</Table.Td>
                      <Table.Td>{durationMinutes} мин</Table.Td>
                      <Table.Td>{description}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Panel>
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 5 }}>
        <EventTypeForm />
      </Grid.Col>
    </Grid>
  );
}
