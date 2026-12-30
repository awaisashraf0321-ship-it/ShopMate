import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import { replaceEntry, saveEntry } from '../offline/send';
import { hasPhoto } from '../helpers/editEntry';
import { refreshEntries } from './useOutbox';
import { t } from '../i18n';

const show = (type, text1, text2) => Toast.show({ type, text1, text2 });

/** The corrected copy can't carry the old photo over, so ask first. */
const agreeToLosePhoto = () =>
  new Promise(resolve =>
    Alert.alert(
      t('edit.photoTitle'),
      t('edit.photoText'),
      [
        {
          text: t('common.cancel'),
          style: 'cancel',
          onPress: () => resolve(false),
        },
        { text: t('edit.photoContinue'), onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

/**
 * Saving for the expense and payment forms: tells the person how it went and
 * resolves to true when the form can close.
 *   kind: 'expense' | 'gave' | 'got';  editing: the old record, or undefined
 */
export const useSaveEntry = ({ kind, editing }) => {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const edit = async body => {
    if (hasPhoto(editing) && !body.image && !(await agreeToLosePhoto())) {
      return false;
    }
    setSaving(true);
    const { status, message } = await replaceEntry({
      kind,
      id: editing.Id,
      body,
    });
    if (status === 'saved') {
      show('success', t('common.changesSaved'));
    } else if (status === 'oldLeft') {
      show('error', t('edit.oldLeft'), t('edit.oldLeftText'));
    } else {
      show(
        'error',
        t('common.changesNotSaved'),
        status === 'offline'
          ? t('common.noInternet')
          : status === 'unsure'
          ? t('edit.unsure')
          : message || t('common.tryAgain'),
      );
    }
    return status === 'saved' || status === 'oldLeft';
  };

  const add = async ({ body, party, savedText, notSavedText }) => {
    setSaving(true);
    const { status, message, photoLost } = await saveEntry({
      kind,
      body,
      party,
    });
    if (status === 'saved') {
      show('success', savedText);
    } else if (status === 'waiting') {
      show(
        'success',
        t('offline.saved'),
        photoLost ? t('offline.photoLost') : t('offline.savedText'),
      );
    } else {
      show('error', notSavedText, message || t('common.tryAgain'));
    }
    return status !== 'failed';
  };

  const save = async entry => {
    if (busy.current) return false; // a second tap must not save it twice
    busy.current = true;
    try {
      const done = editing ? await edit(entry.body) : await add(entry);
      refreshEntries(queryClient);
      return done;
    } catch {
      show('error', entry.notSavedText, t('common.tryAgain'));
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return { save, saving };
};
