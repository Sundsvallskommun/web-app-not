'use client';

import { searchPerson } from '@services/citizen/citizen-service';
import { searchOrganization } from '@services/legalentity/legal-entity-service';
import {
  Button,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  Input,
  RadioButton,
} from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import axios from 'axios';
import { Pen, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { COMPANY, organizationDraft, personDraft, PRIVATE, SearchType, StakeholderDraft } from './stakeholder-draft';
import { hasParty } from './stakeholder-helpers';

const TYPES: SearchType[] = [PRIVATE, COMPANY];

/** The BFF checks the number, check digit included, and answers 400 for one it does not take. */
type SearchProblem = 'invalid_number' | 'not_found' | 'search_failed' | 'already_added';

const problemOf = (error: unknown): SearchProblem => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return 'not_found';
  if (status === 400) return 'invalid_number';
  return 'search_failed';
};

const digitsOf = (number: string): string => number.replace(/[\s-]/g, '');

const find = async (type: SearchType, number: string): Promise<StakeholderDraft> => {
  const digits = digitsOf(number);
  if (type === COMPANY) return organizationDraft(await searchOrganization(digits));
  return personDraft(await searchPerson(digits), digits);
};

interface StakeholderSearchProps {
  /** A person or company found by its number. */
  onFound: (draft: StakeholderDraft) => void;
  /** The handler chose to enter the details by hand instead. */
  onManual: (type: SearchType) => void;
}

/**
 * Finds a person in Citizen by personal number, or a company (or sole trader) in LegalEntity by organization number.
 * One that is not found cannot be added by its number: it may be entered by hand, without one. One the errand already
 * holds, in any role, cannot be added again.
 */
const StakeholderSearch = ({ onFound, onManual }: StakeholderSearchProps) => {
  const { t } = useTranslation();
  const id = useId();
  const [type, setType] = useState<SearchType>(PRIVATE);
  const [number, setNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState<SearchProblem>();

  const onSearch = async () => {
    setProblem(undefined);
    setSearching(true);
    try {
      const draft = await find(type, number);
      const stakeholders = useErrandStore.getState().errand?.stakeholders ?? [];
      if (draft.partyId && hasParty(stakeholders, draft.partyId)) {
        setProblem('already_added');
      } else {
        onFound(draft);
      }
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setSearching(false);
    }
  };

  const problemText =
    problem === 'invalid_number' || problem === 'already_added' ?
      t(`supporterrand:stakeholder.${problem}_${type}`)
    : problem && t(`supporterrand:stakeholder.${problem}`);

  return (
    <div className="flex flex-col gap-24">
      <fieldset className="border-0 m-0 p-0">
        <legend className="text-label-medium mb-8 p-0">{t('supporterrand:stakeholder.kind')}</legend>
        {/* The group lays the options out; it does not pass changes on, so each option handles its own. */}
        <RadioButton.Group inline name={`${id}-kind`}>
          {TYPES.map((option) => (
            <RadioButton
              key={option}
              value={option}
              checked={type === option}
              onChange={() => {
                setType(option);
                setProblem(undefined);
              }}
            >
              {t(`supporterrand:stakeholder.${option}`)}
            </RadioButton>
          ))}
        </RadioButton.Group>
      </fieldset>
      <FormControl id={`${id}-number`} className="w-full" invalid={!!problem}>
        <FormLabel>{t(`supporterrand:stakeholder.number_${type}`)}</FormLabel>
        <FormHelperText>{t(`supporterrand:stakeholder.number_hint_${type}`)}</FormHelperText>
        <div className="flex gap-8">
          <Input
            className="grow"
            inputMode="numeric"
            autoComplete="off"
            value={number}
            onChange={(event) => {
              setNumber(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void onSearch();
              }
            }}
          />
          <Button
            type="button"
            variant="primary"
            color="vattjom"
            leftIcon={<Search aria-hidden />}
            loading={searching}
            loadingText={t('supporterrand:stakeholder.searching')}
            onClick={() => void onSearch()}
          >
            {t('supporterrand:stakeholder.search')}
          </Button>
        </div>
        {problemText ?
          <FormErrorMessage>{problemText}</FormErrorMessage>
        : null}
      </FormControl>
      <Button
        type="button"
        variant="tertiary"
        className="self-start"
        leftIcon={<Pen aria-hidden />}
        onClick={() => {
          onManual(type);
        }}
      >
        {t('supporterrand:stakeholder.manual')}
      </Button>
    </div>
  );
};

export default StakeholderSearch;
