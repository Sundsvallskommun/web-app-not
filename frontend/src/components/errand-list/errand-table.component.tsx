'use client';

import { SupportErrand } from '@data-contracts/backend/data-contracts';
import { Button, SortMode, Table } from '@sk-web-gui/react';
import { ArrowRight } from 'lucide-react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrandSortKey, SortDirection } from './errand-list-params';
import { useErrandColumns } from './use-errand-columns';

interface ErrandTableProps {
  label: string;
  errands: SupportErrand[];
  /** Undefined while they are fetched. */
  adminNames: ReadonlyMap<string, string> | undefined;
  sortKey: ErrandSortKey;
  direction: SortDirection;
  onSort: (sortKey: ErrandSortKey) => void;
  footer: ReactNode;
}

const SORT_MODES = { asc: SortMode.ASC, desc: SortMode.DESC };

const ErrandTable = ({ label, errands, adminNames, sortKey, direction, onSort, footer }: ErrandTableProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const columns = useErrandColumns(adminNames);

  return (
    <Table aria-label={label} scrollable="x">
      <Table.Header>
        {columns.map((column) => {
          const columnSortKey = column.sortKey;
          const columnLabel = t(`errands:column.${column.labelKey}`);
          if (!columnSortKey) return <Table.HeaderColumn key={column.labelKey}>{columnLabel}</Table.HeaderColumn>;
          const active = columnSortKey === sortKey;
          return (
            <Table.HeaderColumn key={column.labelKey} aria-sort={active ? SORT_MODES[direction] : 'none'}>
              <Table.SortButton
                isActive={active}
                sortOrder={SORT_MODES[direction]}
                onClick={() => {
                  onSort(columnSortKey);
                }}
              >
                {columnLabel}
              </Table.SortButton>
            </Table.HeaderColumn>
          );
        })}
        {/* relative keeps the sr-only text inside the table's scroll area, so it doesn't widen the page. */}
        <Table.HeaderColumn className="relative">
          <span className="sr-only">{t('errands:column.open')}</span>
        </Table.HeaderColumn>
      </Table.Header>
      <Table.Body>
        {errands.map((errand) => {
          const { errandNumber } = errand;
          const href = errandNumber ? `/arende/${encodeURIComponent(errandNumber)}` : undefined;
          return (
            <Table.Row
              key={errand.id}
              className={href && 'cursor-pointer'}
              // For the mouse; the keyboard uses the link.
              onClick={() => {
                if (href) router.push(href);
              }}
            >
              {columns.map((column) => (
                <Table.Column key={column.labelKey}>{column.render(errand)}</Table.Column>
              ))}
              <Table.Column>
                {href && (
                  <Button.Component
                    as={NextLink}
                    href={href}
                    aria-label={t('errands:open_errand', { errandNumber })}
                    variant="tertiary"
                    size="sm"
                    iconButton
                    leftIcon={<ArrowRight />}
                    onClick={(event: MouseEvent) => {
                      event.stopPropagation();
                    }}
                  />
                )}
              </Table.Column>
            </Table.Row>
          );
        })}
      </Table.Body>
      {/* Table only finds its footer as a direct child. */}
      <Table.Footer>{footer}</Table.Footer>
    </Table>
  );
};

export default ErrandTable;
