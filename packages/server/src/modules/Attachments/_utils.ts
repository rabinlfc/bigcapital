import { ForbiddenException } from '@nestjs/common';
import type { Ability } from '@casl/ability';
import { ServiceError } from '../Items/ServiceError';
import { ATTACHMENT_TARGETS, ERRORS } from './constants';

export const validateLinkModelExists = (LinkModel) => {
  if (!LinkModel) {
    throw new ServiceError(ERRORS.DOCUMENT_LINK_REF_INVALID);
  }
};

export const validateLinkModelEntryExists = (foundLinkModel) => {
  if (!foundLinkModel) {
    throw new ServiceError(ERRORS.DOCUMENT_LINK_ID_INVALID);
  }
};

/**
 * Attaching a document changes the transaction, so it takes the permission to
 * edit that type of transactions besides the one of the documents.
 * @param {Ability} ability - Ability of the caller.
 * @param {string} modelRef - Type of the transaction.
 */
export const validateCanEditLinkTarget = (
  ability: Ability,
  modelRef: string,
) => {
  const target = ATTACHMENT_TARGETS.find(([ref]) => ref === modelRef);

  if (target && !ability.can('Edit', target[1])) {
    throw new ForbiddenException(
      `You do not have permission to Edit ${target[1]}`,
    );
  }
};
