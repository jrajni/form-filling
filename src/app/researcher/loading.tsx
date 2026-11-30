import { Skeleton, Stack, Text } from '@mantine/core';

export default function ResearcherLoading() {
  return (
    <Stack role="status" aria-busy="true">
      <Text>Loading researcher dashboard…</Text>
      <Skeleton height={80} />
      <Skeleton height={120} />
    </Stack>
  );
}
