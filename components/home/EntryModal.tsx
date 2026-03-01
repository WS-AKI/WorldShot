import React from 'react';
import { Modal, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { SafeImage } from '@/components/ui/SafeImage';
import { COLORS, Spacing } from '@/constants/design';

type Props = {
  visible: boolean;
  selectedModeName: string;
  myPhotoUri: string | null;
  practiceMode: boolean;
  rates: Record<string, { sol: number; skr: number; name: string }>;
  selectedMode: string | null;
  onCamera: () => void;
  onGallery: () => void;
  onPaySol: () => void;
  onPaySkr: () => void;
  onPracticeSubmit: () => void;
  onClose: () => void;
  labels: {
    entryBattle: string;
    paymentMethod: string;
    cancel: string;
    selectPhoto: string;
    camera: string;
    gallery: string;
    practiceMode: string;
  };
};

export function EntryModal({
  visible,
  selectedModeName,
  myPhotoUri,
  practiceMode,
  rates,
  selectedMode,
  onCamera,
  onGallery,
  onPaySol,
  onPaySkr,
  onPracticeSubmit,
  onClose,
  labels,
}: Props) {
  return (
    <Modal transparent visible={visible} animationType="slide">
      <View style={styles.overlay}>
        <GlassCard style={styles.content}>
          <Text style={styles.title}>{labels.entryBattle}</Text>
          <Text style={styles.subtitle}>{selectedModeName}</Text>
          <View style={styles.previewBox}>
            {myPhotoUri ? (
              <SafeImage source={{ uri: myPhotoUri }} style={styles.previewImage} resizeMode="cover" />
            ) : (
              <Text style={styles.previewPlaceholder}>{labels.selectPhoto}</Text>
            )}
          </View>
          <View style={styles.camRow}>
            <TouchableOpacity style={styles.camBtn} onPress={onCamera}>
              <Text style={styles.camBtnText}>📸 {labels.camera}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.camBtn} onPress={onGallery}>
              <Text style={styles.camBtnText}>🖼️ {labels.gallery}</Text>
            </TouchableOpacity>
          </View>
          {practiceMode ? (
            <NeonButton
              style={myPhotoUri ? styles.payBtnFull : [styles.payBtnFull, styles.payBtnDisabled]}
              onPress={onPracticeSubmit}
              disabled={!myPhotoUri}
            >
              {labels.practiceMode}
            </NeonButton>
          ) : (
            <>
              <Text style={styles.paySectionLabel}>{labels.paymentMethod}</Text>
              <View style={styles.payRow}>
                <NeonButton
                  style={myPhotoUri ? styles.payBtn : [styles.payBtn, styles.payBtnDisabled]}
                  onPress={onPaySol}
                  disabled={!myPhotoUri}
                >
                  {`${selectedMode ? rates[selectedMode]?.sol ?? 0 : 0} SOL`}
                </NeonButton>
                <NeonButton
                  style={myPhotoUri ? styles.payBtn : [styles.payBtn, styles.payBtnDisabled]}
                  onPress={onPaySkr}
                  disabled={!myPhotoUri}
                >
                  {`${selectedMode ? rates[selectedMode]?.skr ?? 0 : 0} SKR`}
                </NeonButton>
              </View>
            </>
          )}
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>{labels.cancel}</Text>
          </TouchableOpacity>
        </GlassCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  content: {
    width: '88%',
    maxWidth: 360,
    padding: 24,
    alignItems: 'center',
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '900', marginBottom: 4, letterSpacing: 1 },
  subtitle: { color: COLORS.primary, fontSize: 14, marginBottom: 16, fontWeight: '600' },
  previewBox: {
    width: 160,
    height: 160,
    backgroundColor: COLORS.bg,
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewImage: { width: '100%', height: '100%' },
  previewPlaceholder: { color: COLORS.textDim, fontSize: 14, textAlign: 'center', marginTop: 64 },
  camRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  camBtn: {
    backgroundColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  camBtnText: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
  paySectionLabel: { color: COLORS.textDim, fontSize: 12, marginBottom: 10, alignSelf: 'stretch' },
  payRow: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 8 },
  payBtn: { flex: 1 },
  payBtnFull: { flex: 0, width: '100%' },
  payBtnDisabled: { opacity: 0.5 },
  cancelBtn: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 24 },
  cancelText: { color: COLORS.textDim, fontSize: 14, fontWeight: '600' },
});
