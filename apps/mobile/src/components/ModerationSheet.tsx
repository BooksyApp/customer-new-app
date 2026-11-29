import React, { useEffect, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '@/components/BottomSheet';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import { getSession } from '@/lib/session';
import { REASONS, blockSalon, hideReviewAuthor, isSalonBlocked, modApi, registerModerationSheet, unblockSalon, type ModTarget, type ReportReason } from '@/lib/moderation';

type Step = 'menu' | 'report' | 'block' | 'sent' | 'blocked';
const REASON_KEY: Record<ReportReason, string> = { SPAM: 'mdRSpam', ABUSE: 'mdRAbuse', NUDITY: 'mdRNudity', FAKE: 'mdRFake', OTHER: 'mdROther' };

/** The one report / block sheet (Guideline 1.2). Mounted once in app/_layout; screens open it with moderate(target). */
export function ModerationHost() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [target, setTarget] = useState<ModTarget | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    registerModerationSheet((x) => {
      if (!getSession()?.token) { router.push('/auth' as any); return; } // guests browse only: reporting and blocking need an account
      setTarget(x); setStep('menu'); setReason(null); setNote(''); setErr(false); setBusy(false); setOpen(true);
    });
    return () => registerModerationSheet(null);
  }, []);
  const close = () => { setOpen(false); target?.onClose?.(); };
  if (!target) return null;

  const review = target.type === 'REVIEW';
  const blocked = target.blocked ?? isSalonBlocked(target.salonId);
  const canBlockSalon = !review && !!target.salonId;
  const who = review ? (target.authorName || tr('mdThisUser')) : (target.salonName || tr('mdThisSalon'));
  const reportTitle = tr(({ LOOK: 'mdRepLook', STORY: 'mdRepStory', REVIEW: 'mdRepReview', CONVERSATION: 'mdRepChat', SALON: 'mdRepSalon' } as const)[target.type]);

  const run = async (f: (tk: string) => Promise<unknown>, next: Step) => {
    const tk = getSession()?.token; if (!tk) { close(); router.push('/auth' as any); return; }
    setBusy(true); setErr(false);
    try { await f(tk); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); setStep(next); }
    catch { setErr(true); }
    finally { setBusy(false); }
  };
  const send = () => reason && run((tk) => modApi.report(tk, target.type, target.id, reason, note), 'sent');
  const doBlock = () => run((tk) => (review ? hideReviewAuthor(tk, target.id) : blockSalon(tk, target.salonId!)), 'blocked');
  const doUnblock = () => run((tk) => unblockSalon(tk, target.salonId!), 'menu').then(close);

  const Row = ({ icon, label, sub, danger, onPress }: { icon: string; label: string; sub?: string; danger?: boolean; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: danger ? t.gsoft : t.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={danger ? t.gink : t.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.b, fontSize: 15, color: danger ? t.gink : t.ink }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: font.m, fontSize: 12.5, color: t.muted, marginTop: 2, lineHeight: 17 }}>{sub}</Text> : null}
      </View>
      <Icon name="chev" size={18} color={t.ink3} />
    </Pressable>
  );
  const H = ({ title, sub }: { title: string; sub?: string }) => (
    <View style={{ marginBottom: 6 }}>
      <Text style={{ fontFamily: font.x, fontSize: 20, letterSpacing: -0.4, color: t.ink }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: font.m, fontSize: 13.5, color: t.muted, marginTop: 4, lineHeight: 19 }}>{sub}</Text> : null}
    </View>
  );
  const Err = () => (err ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.gink, marginTop: 10 }}>{tr('mdFail')}</Text> : null);

  return (
    <BottomSheet open={open} onClose={close}>
      <View style={{ paddingBottom: Math.max(ins.bottom, 16) + 4 }}>
        {step === 'menu' && (
          <>
            <H title={who} />
            <Row icon="info" label={tr('mdReport')} sub={tr('mdReportSub')} onPress={() => setStep('report')} />
            {review && <Row icon="eyeoff" danger label={tr('mdHideUser')} sub={tr('mdHideUserSub')} onPress={() => setStep('block')} />}
            {canBlockSalon && !blocked && <Row icon="lock" danger label={tr('mdBlock')} sub={tr('mdBlockSub')} onPress={() => setStep('block')} />}
            {canBlockSalon && blocked && <Row icon="lock" label={tr('mdUnblock')} sub={tr('mdUnblockSub')} onPress={doUnblock} />}
            <Err />
          </>
        )}
        {step === 'report' && (
          <>
            <H title={reportTitle} sub={tr('mdWhy')} />
            <View style={{ gap: 8, marginTop: 6 }}>
              {REASONS.map((r) => {
                const on = reason === r;
                return (
                  <Pressable key={r} onPress={() => setReason(r)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={tr(REASON_KEY[r])}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderColor: on ? t.violet : t.line, backgroundColor: on ? t.vsoft : t.surface }}>
                    <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? t.violet : t.ink3, alignItems: 'center', justifyContent: 'center' }}>
                      {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.violet }} /> : null}
                    </View>
                    <Text style={{ flex: 1, fontFamily: font.s, fontSize: 14.5, color: t.ink }}>{tr(REASON_KEY[r])}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput value={note} onChangeText={setNote} placeholder={tr('mdNotePh')} placeholderTextColor={t.dark ? '#7d7390' : '#9a8f83'} multiline maxLength={500} accessibilityLabel={tr('mdNotePh')}
              style={{ marginTop: 12, minHeight: 72, maxHeight: 120, borderRadius: 16, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, fontFamily: font.m, fontSize: 14, color: t.ink, textAlignVertical: 'top', outlineStyle: 'none' } as any} />
            <Err />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button label={tr('mdBack')} kind="outline" size="md" onPress={() => setStep('menu')} style={{ flex: 1 }} />
              <Button label={busy ? '…' : tr('mdSend')} size="md" disabled={!reason || busy} onPress={send} style={{ flex: 1.4 }} />
            </View>
          </>
        )}
        {step === 'block' && (
          <>
            <H title={review ? tr('mdHideConfirmT').replace('{n}', who) : tr('mdBlockConfirmT').replace('{n}', who)} sub={review ? tr('mdHideConfirmS') : tr('mdBlockConfirmS')} />
            <Err />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Button label={tr('mdCancel')} kind="outline" size="md" onPress={() => setStep('menu')} style={{ flex: 1 }} />
              <Pressable onPress={doBlock} disabled={busy} accessibilityRole="button" accessibilityLabel={review ? tr('mdHideUser') : tr('mdBlock')}
                style={{ flex: 1.4, height: 44, borderRadius: 999, backgroundColor: t.guava, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ fontFamily: font.b, fontSize: 15, color: '#fff' }}>{review ? tr('mdHideUser') : tr('mdBlock')}</Text>}
              </Pressable>
            </View>
          </>
        )}
        {(step === 'sent' || step === 'blocked') && (
          <View style={{ alignItems: 'center', paddingTop: 6 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.oksoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon name="check" size={26} color={t.ok} /></View>
            <Text style={{ fontFamily: font.x, fontSize: 19, color: t.ink, textAlign: 'center' }}>{step === 'sent' ? tr('mdSentT') : review ? tr('mdHiddenT') : tr('mdBlockedT')}</Text>
            <Text style={{ fontFamily: font.m, fontSize: 13.5, color: t.muted, textAlign: 'center', marginTop: 6, lineHeight: 19 }}>{step === 'sent' ? tr('mdSentS') : tr('mdBlockedS')}</Text>
            {step === 'sent' && (canBlockSalon && !isSalonBlocked(target.salonId) || review) ? (
              <Pressable onPress={() => setStep('block')} accessibilityRole="button" style={{ marginTop: 14, paddingVertical: 8 }}>
                <Text style={{ fontFamily: font.b, fontSize: 14, color: t.gink }}>{review ? tr('mdHideUser') : tr('mdBlockToo').replace('{n}', who)}</Text>
              </Pressable>
            ) : null}
            <Button label={tr('mdDone')} kind="ink" size="md" onPress={close} style={{ alignSelf: 'stretch', marginTop: 14 }} />
          </View>
        )}
      </View>
    </BottomSheet>
  );
}
