'use client';

import { Tabs } from '@mantine/core';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

export function ResearcherTabs({ dashboard, addPatient, participants }: {
  dashboard: ReactNode; addPatient: ReactNode; participants: ReactNode;
}) {
  const parameters = useSearchParams();
  const requested = parameters.get('tab');
  const selected = requested === 'add-patient' || requested === 'participants' ? requested : 'dashboard';

  function selectTab(value: string | null) {
    if (!value || value === selected) return;
    const url = new URL(window.location.href);
    if (value === 'dashboard') url.searchParams.delete('tab');
    else url.searchParams.set('tab', value);
    window.history.pushState(null, '', url);
  }

  return (
    <Tabs value={selected} onChange={selectTab} color="teal"
      styles={{ tab: { minWidth: 0, paddingInline: '0.5rem' }, tabLabel: { whiteSpace: 'normal', lineHeight: 1.2 } }}>
      <Tabs.List grow aria-label="Researcher workspace">
        <Tabs.Tab value="dashboard">Dashboard</Tabs.Tab>
        <Tabs.Tab value="add-patient">Add Patient</Tabs.Tab>
        <Tabs.Tab value="participants">Assigned Participants</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="dashboard" pt="lg">{dashboard}</Tabs.Panel>
      <Tabs.Panel value="add-patient" pt="lg">{addPatient}</Tabs.Panel>
      <Tabs.Panel value="participants" pt="lg">{participants}</Tabs.Panel>
    </Tabs>
  );
}
