import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { File as ExpoFile, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableCard } from '@/components/PressableCard';
import { getCueErrorMessage } from '@/services/serviceErrors';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';
import type { CueToolId } from '@/tools';

export type MediaPreviewSource = 'screen-capture' | 'screenshot' | 'upload';

type MediaPreviewModalProps = {
  visible: boolean;
  imageUri?: string;
  imageBase64?: string;
  imageWidth?: number;
  imageHeight?: number;
  source?: MediaPreviewSource;
  onClose: () => void;
  onUseWithTool: (toolId: CueToolId, imageBase64: string) => void;
};

const sourceLabels: Record<MediaPreviewSource, string> = {
  'screen-capture': 'Screen Capture',
  screenshot: 'Screenshot',
  upload: 'Upload',
};

const previewTools: { id: CueToolId; label: string }[] = [
  { id: 'explain', label: 'Explain' },
  { id: 'summarize', label: 'Summarize' },
  { id: 'translate', label: 'Translate' },
];

function splitImageData(value: string, fallbackMimeType: string) {
  const match = /^data:(image\/[\w.+-]+);base64,([\s\S]+)$/.exec(value);
  return match
    ? { base64: match[2], mimeType: match[1] }
    : { base64: value, mimeType: fallbackMimeType };
}

function bytesFromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function writeImageToCache(base64: string, mimeType: string) {
  const extension = mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const file = new ExpoFile(
    Paths.cache,
    `utipal-preview-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${extension}`,
  );
  file.create();
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

export function MediaPreviewModal({
  visible,
  imageUri,
  imageBase64,
  imageWidth,
  imageHeight,
  source = 'upload',
  onClose,
  onUseWithTool,
}: MediaPreviewModalProps) {
  const { theme } = useCueTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [loadedSize, setLoadedSize] = useState<{
    uri: string;
    width: number;
    height: number;
  }>();
  const [zoomedUri, setZoomedUri] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const reduceMotion = useReducedMotion();
  const imageLabel = sourceLabels[source];
  const imageMimeType = imageUri?.match(/^data:(image\/[\w.+-]+);/)?.[1] ?? 'image/jpeg';
  const actualSize =
    imageWidth && imageHeight
      ? { width: imageWidth, height: imageHeight }
      : loadedSize?.uri === imageUri
        ? loadedSize
        : undefined;
  const zoomed = Boolean(imageUri && zoomedUri === imageUri);

  useEffect(() => {
    if (!visible || !imageUri || (imageWidth && imageHeight)) return;
    let active = true;
    Image.getSize(
      imageUri,
      (imageWidthValue, imageHeightValue) => {
        if (active) {
          setLoadedSize({
            uri: imageUri,
            width: imageWidthValue,
            height: imageHeightValue,
          });
        }
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [imageHeight, imageUri, imageWidth, visible]);

  const handleClose = () => {
    setZoomedUri(undefined);
    setLoadedSize(undefined);
    setNotice('');
    onClose();
  };

  const getBase64 = async () => {
    if (imageBase64) return splitImageData(imageBase64, imageMimeType);
    if (!imageUri) throw new Error('This image is no longer available.');
    if (imageUri.startsWith('data:image/')) {
      return splitImageData(imageUri, imageMimeType);
    }
    if (Platform.OS !== 'web') {
      return { base64: await new ExpoFile(imageUri).base64(), mimeType: imageMimeType };
    }
    const blob = await (await fetch(imageUri)).blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.readAsDataURL(blob);
    });
    return splitImageData(dataUrl, blob.type || imageMimeType);
  };

  const getLocalFileUri = async () => {
    if (!imageUri) throw new Error('This image is no longer available.');
    if (imageUri.startsWith('file://')) return imageUri;
    const { base64, mimeType } = await getBase64();
    return writeImageToCache(base64, mimeType);
  };

  const runAction = async (action: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
    } catch (error: unknown) {
      setNotice(getCueErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const copyImage = () =>
    runAction(async () => {
      const { base64 } = await getBase64();
      await Clipboard.setImageAsync(base64);
    }, 'Image copied.');

  const shareImage = () =>
    runAction(async () => {
      if (Platform.OS === 'web') {
        const { base64, mimeType } = await getBase64();
        if (!navigator.share) throw new Error('Image sharing is not available in this browser.');
        const extension = mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
        const file = new File([bytesFromBase64(base64)], `utipal-image.${extension}`, {
          type: mimeType,
        });
        if (navigator.canShare && !navigator.canShare({ files: [file] })) {
          throw new Error('This browser cannot share image files.');
        }
        await navigator.share({ files: [file], title: 'Utipal image' });
        return;
      }
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Sharing is not available on this device.');
      }
      await Sharing.shareAsync(await getLocalFileUri(), {
        dialogTitle: 'Share image',
        mimeType: imageMimeType,
        UTI: 'public.image',
      });
    }, 'Share sheet opened.');

  const saveImage = () =>
    runAction(async () => {
      if (Platform.OS === 'web') {
        const { base64, mimeType } = await getBase64();
        const objectUrl = URL.createObjectURL(
          new Blob([bytesFromBase64(base64)], { type: mimeType }),
        );
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = `utipal-image.${mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg'}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        return;
      }
      const permission = await requestPermissionsAsync(true, ['photo']);
      if (permission.status !== 'granted') {
        throw new Error('Allow photo library access to save this image.');
      }
      await Asset.create(await getLocalFileUri());
    }, Platform.OS === 'web' ? 'Image download started.' : 'Image saved to Photos.');

  const handleUseWithTool = async (toolId: CueToolId) => {
    setBusy(true);
    setNotice('');
    try {
      const { base64 } = await getBase64();
      onUseWithTool(toolId, base64);
      handleClose();
    } catch (error: unknown) {
      setNotice(getCueErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const shellWidth = Math.min(width, 430);
  const frameWidth = Math.max(0, shellWidth - tokens.spacing.screen * 2);
  const fitHeight = Math.max(
    160,
    Math.min(
      height * 0.55,
      height - insets.top - insets.bottom - 300,
    ),
  );
  const previewWidth = zoomed && actualSize ? actualSize.width : frameWidth;
  const previewHeight = zoomed && actualSize ? actualSize.height : fitHeight;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={handleClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.background }]}>
        <View
          style={[
            styles.screen,
            {
              paddingTop: Math.max(insets.top, tokens.spacing.md),
              paddingBottom: Math.max(insets.bottom, tokens.spacing.md),
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>Image preview</Text>
              <Text style={[styles.badge, { color: theme.textSecondary, borderColor: theme.borderSubtle }]}>
                {imageLabel}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close image preview"
              hitSlop={10}
              onPress={handleClose}
              style={[styles.closeButton, { backgroundColor: theme.surfacePill }]}>
              <Ionicons name="close" size={20} color={theme.textPrimary} />
            </Pressable>
          </View>

          <View style={[styles.imageFrame, { backgroundColor: theme.surface }]}>
            {imageUri ? (
              <ScrollView
                horizontal
                contentContainerStyle={styles.imageScrollContent}
                maximumZoomScale={Platform.OS === 'ios' ? 3 : undefined}
                minimumZoomScale={1}
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                style={styles.imageScroll}>
                <ScrollView
                  contentContainerStyle={styles.imageScrollContent}
                  maximumZoomScale={Platform.OS === 'ios' ? 3 : undefined}
                  minimumZoomScale={1}
                  showsVerticalScrollIndicator={false}>
                  <Image
                    accessibilityLabel={`${imageLabel} preview`}
                    resizeMode={zoomed ? 'center' : 'contain'}
                    source={{ uri: imageUri }}
                    style={{ width: previewWidth, height: previewHeight }}
                  />
                </ScrollView>
              </ScrollView>
            ) : (
              <Text style={[styles.emptyPreview, { color: theme.textSecondary }]}>
                This image is no longer available.
              </Text>
            )}
          </View>

          <View style={styles.zoomRow}>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Pinch to zoom where supported
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={zoomed ? 'Fit image to screen' : 'View image at actual size'}
              disabled={!actualSize}
              onPress={() => setZoomedUri(zoomed ? undefined : imageUri)}
              style={styles.zoomButton}>
              <Ionicons
                name={zoomed ? 'contract-outline' : 'expand-outline'}
                size={15}
                color={actualSize ? theme.accentPrimary : theme.textPlaceholder}
              />
              <Text style={[styles.zoomText, { color: actualSize ? theme.accentPrimary : theme.textPlaceholder }]}>
                {zoomed ? 'Fit' : 'Actual'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <ActionButton
              label="Copy"
              icon="copy-outline"
              disabled={busy || !imageUri}
              onPress={() => void copyImage()}
            />
            <ActionButton
              label="Share"
              icon="share-outline"
              disabled={busy || !imageUri}
              onPress={() => void shareImage()}
            />
            <ActionButton
              label="Save"
              icon="download-outline"
              disabled={busy || !imageUri}
              onPress={() => void saveImage()}
            />
          </View>

          <View style={styles.toolSection}>
            <Text style={[styles.toolHeading, { color: theme.textSecondary }]}>Use with Tool</Text>
            <View style={styles.toolRow}>
              {previewTools.map((tool) => (
                <PressableCard
                  key={tool.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${tool.label} this image`}
                  disabled={busy || !imageUri}
                  onPress={() => void handleUseWithTool(tool.id)}
                  style={[
                    styles.toolButton,
                    { backgroundColor: theme.surfacePill, borderColor: theme.borderSubtle },
                  ]}>
                  <Text style={[styles.toolLabel, { color: theme.textPrimary }]}>{tool.label}</Text>
                </PressableCard>
              ))}
            </View>
          </View>

          {notice ? (
            <Text accessibilityRole="status" style={[styles.notice, { color: theme.textSecondary }]}>
              {notice}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function ActionButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  disabled: boolean;
  onPress: () => void;
}) {
  const { theme } = useCueTheme();
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${label} image`}
      disabled={disabled}
      onPress={onPress}
      style={[styles.actionButton, { backgroundColor: theme.surfacePill }]}>
      <Ionicons name={icon} size={17} color={theme.textPrimary} />
      <Text style={[styles.actionLabel, { color: theme.textPrimary }]}>{label}</Text>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: tokens.spacing.screen,
    gap: tokens.spacing.md,
  },
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  title: {
    fontFamily: tokens.typography.fontFamily.displayMedium,
    fontSize: tokens.typography.size.title,
  },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xxs,
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: tokens.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFrame: {
    flex: 1,
    minHeight: 0,
    borderRadius: tokens.radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageScroll: {
    flex: 1,
    width: '100%',
  },
  imageScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPreview: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.body,
  },
  zoomRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hint: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
  },
  zoomButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
    paddingVertical: tokens.spacing.xs,
    paddingLeft: tokens.spacing.sm,
  },
  zoomText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  actionRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  actionButton: {
    flex: 1,
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    borderRadius: tokens.radius.md,
  },
  actionLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  toolSection: {
    gap: tokens.spacing.sm,
  },
  toolHeading: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  toolRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  toolButton: {
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
  },
  toolLabel: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  notice: {
    minHeight: 18,
    textAlign: 'center',
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
  },
});
