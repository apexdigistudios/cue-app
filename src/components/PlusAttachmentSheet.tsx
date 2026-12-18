import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { captureScreen } from 'react-native-view-shot';
import { useState } from 'react';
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
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';

import { PressableCard } from '@/components/PressableCard';
import type { MediaPreviewSource } from '@/components/MediaPreviewModal';
import { cueTools, type CueToolId } from '@/tools';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

export type CueImageAttachment = {
  uri: string;
  base64: string;
  width: number;
  height: number;
  source?: MediaPreviewSource;
};

export type AttachmentAction =
  | 'deep-thinking'
  | 'chat-rizz'
  | 'web-facts'
  | 'files-text';

type PlusAttachmentSheetProps = {
  visible: boolean;
  selectedImageUri?: string;
  onPreviewSelectedImage?: () => void;
  onClose: () => void;
  onSelectImage: (image: CueImageAttachment) => void;
  onAction: (action: AttachmentAction) => void;
};

const actions: {
  id: AttachmentAction;
  toolId: CueToolId;
  title: string;
  detail: string;
}[] = [
  {
    id: 'deep-thinking',
    toolId: 'explain',
    title: 'Deep Thinking',
    detail: 'A careful, detailed answer',
  },
  {
    id: 'chat-rizz',
    toolId: 'reply-helper',
    title: 'Chat & Rizz Reply',
    detail: 'Craft smart replies for any convo',
  },
  {
    id: 'web-facts',
    toolId: 'fact-check',
    title: 'Fact-Check',
    detail: 'Assess visible claims carefully',
  },
  {
    id: 'files-text',
    toolId: 'extract-text',
    title: 'Add Files / Text',
    detail: 'Summarize articles, notes, or docs',
  },
];

const mediaTiles = [
  { label: 'Camera', emoji: '📷', kind: 'camera' },
  { label: 'Photos', emoji: '🖼️', kind: 'gallery' },
  { label: 'Utipal View', emoji: '📱', kind: 'capture' },
  { label: 'Recent', emoji: '🕘', kind: 'gallery' },
] as const;

export function PlusAttachmentSheet({
  visible,
  selectedImageUri,
  onPreviewSelectedImage,
  onClose,
  onSelectImage,
  onAction,
}: PlusAttachmentSheetProps) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState('');
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const tileSize = Math.min(80, Math.max(62, (Math.min(width, 430) - 74) / 4));

  const handleAsset = (
    asset: ImagePicker.ImagePickerAsset,
    tileIndex: number,
    source: MediaPreviewSource = 'upload',
  ) => {
    if (!asset.base64) {
      setError('Utipal could not read this image. Try choosing it again.');
      return;
    }
    setSelectedTile(tileIndex);
    setError('');
    onClose();
    onSelectImage({
      uri: asset.uri,
      base64: asset.base64,
      width: asset.width,
      height: asset.height,
      source,
    });
  };

  const chooseFromLibrary = async (tileIndex: number) => {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.85,
        selectionLimit: 1,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('No image was returned by the photo picker.');
      handleAsset(asset, tileIndex);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Could not open your photo library.');
    }
  };

  const takePhoto = async () => {
    setError('');
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Allow camera access in Settings to take a photo for Utipal.');
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.85,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('No image was returned by the camera.');
      handleAsset(asset, 0, 'screenshot');
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Could not open the camera.');
    }
  };

  const captureCueView = async (tileIndex: number) => {
    setError('');
    try {
      const uri = await captureScreen({
        format: 'jpg',
        quality: 0.65,
        width: Math.min(width, 430),
        result: 'data-uri',
      });
      if (!uri.startsWith('data:image/')) {
        throw new Error('Utipal could not capture this app view.');
      }
      setSelectedTile(tileIndex);
      onClose();
      onSelectImage({
        uri,
        base64: uri,
        width: Math.min(width, 430),
        height: Math.max(1, Math.round(width * 1.8)),
        source: 'screen-capture',
      });
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? `${cause.message} Choose a screenshot or image from Photos instead.`
          : 'Utipal could not capture this app view. Choose an image from Photos instead.',
      );
    }
  };

  const activateAction = (action: AttachmentAction) => {
    onClose();
    onAction(action);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        {visible ? (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(180)}
            style={styles.backdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close attachment sheet"
              onPress={onClose}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        ) : null}
        {visible ? (
          <Animated.View
            accessibilityViewIsModal
            entering={
              reduceMotion
                ? undefined
                : SlideInDown
                    .springify()
                    .damping(tokens.springs.standard.damping)
                    .stiffness(tokens.springs.standard.stiffness)
            }
            style={[
              styles.sheet,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderSubtle,
                maxHeight: height * 0.91,
                paddingBottom: Math.max(insets.bottom, 14),
              },
            ]}>
          <View style={[styles.grabber, { backgroundColor: theme.textSecondary }]} />
          <View style={styles.header}>
            <Text style={[styles.heading, { color: theme.textPrimary }]}>Utipal</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void chooseFromLibrary(1)}
              style={styles.allPhotosButton}>
              <Text style={[styles.allPhotosText, { color: theme.accentPrimary }]}>All Photos</Text>
              <Ionicons name="chevron-forward" size={13} color={theme.accentPrimary} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}>
            <View style={styles.mediaRow}>
              {mediaTiles.map((tile, index) => {
                const selected = selectedTile === index && Boolean(selectedImageUri);
                return (
                  <PressableCard
                    key={tile.label}
                    accessibilityRole="button"
                    accessibilityLabel={
                      tile.kind === 'camera'
                        ? 'Take a photo'
                        : tile.kind === 'capture'
                          ? 'Capture Utipal app view'
                          : `Choose from ${tile.label}`
                    }
                    onPress={() => {
                      if (tile.kind === 'camera') void takePhoto();
                      else if (tile.kind === 'capture') void captureCueView(index);
                      else void chooseFromLibrary(index);
                    }}
                    style={{ width: tileSize, height: tileSize }}>
                    <View
                      style={[
                        styles.mediaTile,
                        {
                          width: tileSize,
                          height: tileSize,
                          backgroundColor: theme.surface,
                          borderColor: selected ? theme.accentPrimary : theme.borderSubtle,
                        },
                      ]}>
                      {selected && selectedImageUri ? (
                        <Pressable
                          accessibilityRole={onPreviewSelectedImage ? 'button' : undefined}
                          accessibilityLabel={
                            onPreviewSelectedImage ? 'Preview selected image' : undefined
                          }
                          disabled={!onPreviewSelectedImage}
                          onPress={onPreviewSelectedImage}
                          style={StyleSheet.absoluteFill}>
                          <Image
                            source={{ uri: selectedImageUri }}
                            style={styles.selectedPhoto}
                            accessibilityLabel="Selected image"
                          />
                        </Pressable>
                      ) : (
                        <Text style={styles.mediaEmoji}>{tile.emoji}</Text>
                      )}
                      {selected ? (
                        <View style={[styles.selectionMark, { backgroundColor: theme.accentPrimary }]}>
                          <Ionicons name="checkmark" size={12} color={tokens.ai.onAccent} />
                        </View>
                      ) : null}
                    </View>
                  </PressableCard>
                );
              })}
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={[styles.error, { color: theme.warning }]}>
                {error}
              </Text>
            ) : null}
            <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => void chooseFromLibrary(1)}
              style={styles.analyzeRow}>
              <Ionicons
                name="scan-outline"
                size={20}
                color={tokens.ai.toolTints.extractText}
                style={styles.actionIcon}
              />
              <View style={styles.actionCopy}>
                <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                  Analyze Image / Screenshot
                </Text>
                <Text style={[styles.actionDetail, { color: theme.textSecondary }]}>
                  Choose a photo or capture Utipal&apos;s current view
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={theme.textSecondary} />
            </Pressable>
            {actions.map((action) => {
              const tool = cueTools.find((item) => item.id === action.toolId);
              if (!tool) return null;
              return (
                <Pressable
                  key={action.id}
                  accessibilityRole="button"
                  onPress={() => activateAction(action.id)}
                  style={styles.actionRow}>
                  <Ionicons
                    name={tool.icon}
                    size={20}
                    color={tokens.ai.toolTints[tool.tint]}
                    style={styles.actionIcon}
                  />
                  <View style={styles.actionCopy}>
                    <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                      {action.title}
                    </Text>
                    <Text style={[styles.actionDetail, { color: theme.textSecondary }]}>
                      {action.detail}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={theme.textSecondary} />
                </Pressable>
              );
            })}
          </ScrollView>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tokens.colors.effects.backdrop,
  },
  sheet: {
    width: '100%',
    maxWidth: 430,
    borderWidth: tokens.spacing.hairline,
    borderBottomWidth: 0,
    borderTopLeftRadius: tokens.radius.sheet,
    borderTopRightRadius: tokens.radius.sheet,
    borderCurve: 'continuous',
    paddingHorizontal: tokens.spacing.screen,
    paddingTop: 10,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 5,
    borderRadius: 3,
    opacity: 0.65,
    marginBottom: 13,
  },
  header: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  heading: {
    fontFamily: tokens.typography.fontFamily.displayMedium,
    fontSize: 20,
    letterSpacing: -0.5,
  },
  allPhotosButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  allPhotosText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  scroll: {
    flexShrink: 1,
  },
  content: {
    paddingBottom: 8,
  },
  mediaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  mediaTile: {
    borderWidth: tokens.spacing.hairline,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mediaEmoji: {
    fontSize: 24,
  },
  selectedPhoto: {
    ...StyleSheet.absoluteFill,
    resizeMode: 'cover',
  },
  selectionMark: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 19,
    height: 19,
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    lineHeight: 17,
    marginBottom: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 4,
  },
  analyzeRow: {
    minHeight: 61,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  actionRow: {
    minHeight: 59,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  actionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  actionIcon: {
    width: 23,
    textAlign: 'center',
  },
  actionTitle: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.small,
  },
  actionDetail: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
    lineHeight: 16,
  },
});
