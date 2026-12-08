'use client';
import { useEffect } from 'react';
import { useDocsSearch } from 'fumadocs-core/search/client';
import type { SortedResult } from 'fumadocs-core/search';
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchRequest } from './search.worker';

type Pending = { resolve: (r: SortedResult[]) => void; reject: (e: Error) => void };

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, Pending>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./search.worker.ts', import.meta.url));
  worker.onmessage = ({ data }) => {
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) request?.reject(new Error(data.error));
    else request?.resolve(data.results);
  };
  return worker;
}

function search(query: string) {
  return new Promise<SortedResult[]>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, query } satisfies SearchRequest);
  });
}

const client = { search };

export default function DocsSearchDialog(props: SharedProps) {
  // Start downloading and indexing as soon as the dialog first opens.
  useEffect(() => {
    getWorker();
  }, []);

  const docsSearch = useDocsSearch({ client });

  return (
    <SearchDialog {...docsSearch} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
