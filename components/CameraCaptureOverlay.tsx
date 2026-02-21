/**
 * エントリーモーダル用インラインカメラオーバーレイ。
 * expo-camera の CameraView でアプリ内で即撮影し、ラグを抑える。
 */
import React, { useRef, useState, useCallback, type ComponentRef } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImageManipulator from 'expo-image-manipulator';

import { NeonButton } from '@/components/ui/NeonButton';
import { PressableScale } from '@/components/PressableScale';
import { NeonColors } from '@/constants/theme';
import { Spacing, MIN_TAP_SIZE, Radius } from '@/constants/design';

type Props = {
  visible: boolean;
  onCapture: (uri: string) => void;
  onCancel: () => void;
  /** 撮影後のクロップ: 1:1 にしたい場合 true（デフォルト true） */
  cropAspect1x1?: boolean;
  /** 多言語ラベル */
  labels?: {
    cancel: string;
    takePhoto: string;
    permissionTitle: string;
    permissionMessage: string;
    permissionButton: string;
  };
};

const DEFAULT_LABELS = {
  cancel: 'Cancel',
  takePhoto: 'Take Photo',
  permissionTitle: 'Camera Access',
  permissionMessage: 'Please allow camera access to take photos.',
  permissionButton: 'Allow',
};

export function CameraCaptureOverlay({
  visible,
  onCapture,
  onCancel,
  cropAspect1x1 = true,
  labels: labelsProp,
}: Props) {
  const labels = labelsProp ?? DEFAULT_LABELS;
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const cameraRef = useRef<ComponentRef<typeof CameraView> | null>(null);

  const handleCancel = useCallback(() => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // ignore
    }
    onCancel();
  }, [onCancel]);

  const handleTakePicture = useCallback(async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.5,
        skipProcessing: false,
      });
      if (!photo?.uri) {
        setCapturing(false);
        return;
      }
      let finalUri = photo.uri;
      if (cropAspect1x1 && photo.width && photo.height) {
        const size = Math.min(photo.width, photo.height);
        const originX = Math.floor((photo.width - size) / 2);
        const originY = Math.floor((photo.height - size) / 2);
        const result = await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ crop: { originX, originY, width: size, height: size } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        finalUri = result.uri;
      }
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
      onCapture(finalUri);
    } catch (e) {
      if (__DEV__) console.warn('[CameraCaptureOverlay] takePicture failed:', e);
    } finally {
      setCapturing(false);
    }
  }, [cameraReady, capturing, cropAspect1x1, onCapture]);

  if (!visible) return null;

  if (!permission) {
    return (
      <Modal transparent visible animationType="fade" onRequestClose={handleCancel} statusBarTranslucent>
        <View style={styles.overlay}>
          <View style={styles.permissionCard}>
            <Text style={styles.permissionTitle}>{labels.permissionTitle}</Text>
            <Text style={styles.permissionMessage}>{labels.permissionMessage}</Text>
            <NeonButton onPress={handleCancel} style={styles.btn}>{labels.cancel}</NeonButton>
          </View>
        </View>
      </Modal>
    );
  }

  if (!permission.granted) {
    return (
      <Modal transparent visible animationType="fade" onRequestClose={handleCancel} statusBarTranslucent>
        <View style={styles.overlay}>
          <View style={styles.permissionCard}>
            <Text style={styles.permissionTitle}>{labels.permissionTitle}</Text>
            <Text style={styles.permissionMessage}>{labels.permissionMessage}</Text>
            <NeonButton onPress={requestPermission} style={styles.btn}>{labels.permissionButton}</NeonButton>
            <PressableScale onPress={handleCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>{labels.cancel}</Text>
            </PressableScale>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal transparent visible animationType="slide" onRequestClose={handleCancel} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.cameraContainer}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            mode="picture"
            onCameraReady={() => setCameraReady(true)}
            onMountError={(e) => __DEV__ && console.warn('[CameraCaptureOverlay] mount error:', e.message)}
          />
        </View>
        <View style={styles.controls}>
          <PressableScale onPress={handleCancel} style={styles.controlBtn} accessibilityRole="button">
            <Text style={styles.controlBtnText}>{labels.cancel}</Text>
          </PressableScale>
          <NeonButton
            onPress={handleTakePicture}
            disabled={!cameraReady || capturing}
            style={[styles.captureBtn, (!cameraReady || capturing) && styles.captureBtnDisabled]}
          >
            {capturing ? '...' : labels.takePhoto}
          </NeonButton>
          <View style={styles.controlBtn} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000',
  },
  cameraContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl + 24,
    paddingTop: Spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  controlBtn: {
    minWidth: 80,
    minHeight: MIN_TAP_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlBtnText: {
    color: NeonColors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  captureBtn: {
    minWidth: 120,
    minHeight: MIN_TAP_SIZE,
  },
  captureBtnDisabled: {
    opacity: 0.5,
  },
  permissionCard: {
    backgroundColor: 'rgba(18,18,26,0.98)',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: Spacing.xl,
    margin: Spacing.xl,
    alignItems: 'center',
  },
  permissionTitle: {
    color: NeonColors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: Spacing.sm,
  },
  permissionMessage: {
    color: NeonColors.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  btn: {
    minWidth: 160,
    marginBottom: Spacing.sm,
  },
  cancelBtn: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  cancelBtnText: {
    color: NeonColors.textDim,
    fontSize: 14,
    fontWeight: '600',
  },
});
