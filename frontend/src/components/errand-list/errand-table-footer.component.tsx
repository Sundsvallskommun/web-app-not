'use client';

import { Pagination, Select } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { PAGE_SIZES } from './errand-list-params';

interface ErrandTableFooterProps {
  page: number;
  size: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}

const ErrandTableFooter = ({ page, size, totalPages, onPageChange, onSizeChange }: ErrandTableFooterProps) => {
  const { t } = useTranslation();
  return (
    <>
      <div className="sk-table-bottom-section">
        <label className="sk-table-bottom-section-label" htmlFor="errand-list-size">
          {t('errands:rows_per_page')}
        </label>
        <Select
          id="errand-list-size"
          size="sm"
          value={String(size)}
          onSelectValue={(value) => {
            onSizeChange(Number(value));
          }}
        >
          {PAGE_SIZES.map((pageSize) => (
            <Select.Option key={pageSize} value={String(pageSize)}>
              {t('errands:rows', { rows: pageSize })}
            </Select.Option>
          ))}
        </Select>
      </div>
      <div className="sk-table-paginationwrapper">
        <Pagination pages={totalPages} activePage={page} changePage={onPageChange} showConstantPages fitContainer />
      </div>
      {/* Balances the select, so the paging is centred. */}
      <div className="sk-table-bottom-section spacer" />
    </>
  );
};

export default ErrandTableFooter;
