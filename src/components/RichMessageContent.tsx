import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Markdown, { type ASTNode, type RenderRules } from 'react-native-markdown-display';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { MOTION, SCROLL_CONFIG } from '@/theme/motion';
import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

type ASTNodeWithSourceInfo = ASTNode & { sourceInfo?: string };

const artifactLabels: Record<string, string> = {
  bio: 'Bio',
  caption: 'Caption',
  clause: 'Contract Clause',
  copyable: 'Copyable Text',
  email: 'Email Draft',
  letter: 'Letter Draft',
  message: 'Message Draft',
  template: 'Template',
};

function CopyableFenceCard({ node }: { node: ASTNode }) {
  const { theme } = useCueTheme();
  const reduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sourceInfo = (node as ASTNodeWithSourceInfo).sourceInfo?.trim().toLowerCase() ?? '';
  const language = sourceInfo.split(/\s+/)[0] ?? '';
  const label = artifactLabels[language] ?? (language ? 'Code' : 'Copyable Text');
  const content = node.content.replace(/\n$/, '');

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copyBlock = async () => {
    try {
      const didCopy = await Clipboard.setStringAsync(content);
      if (!didCopy) throw new Error('Clipboard access is unavailable.');
      setCopied(true);
      setError('');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('Could not copy this block. Please try again.');
    }
  };

  return (
    <Animated.View
      entering={
        reduceMotion
          ? undefined
          : FadeInUp.springify()
              .damping(MOTION.standardSpring.damping)
              .stiffness(MOTION.standardSpring.stiffness)
      }
      style={[
        styles.copyableCard,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.borderSubtle },
      ]}>
      <View style={styles.copyableHeader}>
        <Text style={[styles.copyableLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
          hitSlop={8}
          onPress={() => void copyBlock()}
          style={[styles.copyableButton, { backgroundColor: theme.surface }]}>
          <Ionicons
            name={copied ? 'checkmark' : 'copy-outline'}
            size={14}
            color={copied ? theme.success : theme.textPrimary}
          />
          <Text style={[styles.copyableButtonText, { color: theme.textPrimary }]}>
            {copied ? 'Copied' : 'Copy'}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!expanded && contentHeight > SCROLL_CONFIG.codeBlockScrollThreshold}
        onContentSizeChange={(_width, height) => setContentHeight(height)}
        style={{ maxHeight: expanded ? undefined : SCROLL_CONFIG.codeBlockMaxHeight }}>
        <Text
          selectable
          style={[
            styles.copyableText,
            {
              color: theme.textPrimary,
              fontFamily:
                label === 'Code'
                  ? tokens.typography.fontFamily.mono
                  : tokens.typography.fontFamily.body,
            },
          ]}>
          {content}
        </Text>
      </ScrollView>
      {contentHeight > SCROLL_CONFIG.codeBlockScrollThreshold ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? `Collapse ${label.toLowerCase()}` : `Expand ${label.toLowerCase()}`}
          onPress={() => setExpanded((value) => !value)}
          style={styles.expandBlock}>
          <Text style={[styles.expandBlockText, { color: theme.accentPrimary }]}>
            {expanded ? 'Collapse' : 'Expand'}
          </Text>
        </Pressable>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[styles.copyableError, { color: theme.warning }]}>
          {error}
        </Text>
      ) : null}
    </Animated.View>
  );
}

const tableRules: RenderRules = {
  table: (node: ASTNode, children, _parents, styles) => (
    <ScrollView
      key={node.key}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      style={styles.tableScroll}
      contentContainerStyle={styles.tableScrollContent}>
      <View style={styles._VIEW_SAFE_table}>{children}</View>
    </ScrollView>
  ),
  code_block: (node: ASTNode, _children, _parents, styles) => (
    <BoundedCodeBlock
      key={node.key}
      content={node.content.replace(/\n$/, '')}
      containerStyle={styles._VIEW_SAFE_code_block_container}
      textStyle={styles.code_block}
    />
  ),
  fence: (node: ASTNode) => <CopyableFenceCard key={node.key} node={node} />,
  th: (node: ASTNode, children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_th}>
      <Text style={styles.thText}>{children}</Text>
    </View>
  ),
  td: (node: ASTNode, children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_td}>
      <Text style={styles.tdText}>{children}</Text>
    </View>
  ),
};

function BoundedCodeBlock({
  content,
  containerStyle,
  textStyle,
}: {
  content: string;
  containerStyle: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
}) {
  const { theme } = useCueTheme();
  const [expanded, setExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const isLong = contentHeight > SCROLL_CONFIG.codeBlockScrollThreshold;

  return (
    <View style={containerStyle}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!expanded && isLong}
        onContentSizeChange={(_width, height) => setContentHeight(height)}
        style={{ maxHeight: expanded ? undefined : SCROLL_CONFIG.codeBlockMaxHeight }}>
        <Text selectable style={textStyle}>{content}</Text>
      </ScrollView>
      {isLong ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse code block' : 'Expand code block'}
          onPress={() => setExpanded((value) => !value)}
          style={styles.expandBlock}>
          <Text style={[styles.expandBlockText, { color: theme.accentPrimary }]}>
            {expanded ? 'Collapse' : 'Expand'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function RichMessageContent({ content }: { content: string }) {
  const { theme } = useCueTheme();
  const markdownStyles = StyleSheet.create({
    body: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.body,
      fontSize: tokens.typography.size.body,
      lineHeight: 23,
    },
    text: { color: theme.textPrimary },
    paragraph: { marginTop: 0, marginBottom: 8, lineHeight: 23 },
    heading1: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.displayMedium,
      fontSize: 24,
      lineHeight: 31,
      marginTop: 5,
      marginBottom: 8,
    },
    heading2: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.displayMedium,
      fontSize: 20,
      lineHeight: 27,
      marginTop: 5,
      marginBottom: 7,
    },
    heading3: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.bodyBold,
      fontSize: 17,
      marginTop: 4,
      marginBottom: 6,
    },
    strong: { color: theme.textPrimary, fontFamily: tokens.typography.fontFamily.bodyBold },
    em: { color: theme.textPrimary, fontStyle: 'italic' },
    bullet_list: { marginTop: 2, marginBottom: 8 },
    ordered_list: { marginTop: 2, marginBottom: 8 },
    list_item: { marginBottom: 3 },
    bullet_list_icon: { color: theme.accentPrimary, marginLeft: 2, marginRight: 8 },
    ordered_list_icon: { color: theme.accentPrimary, marginLeft: 2, marginRight: 8 },
    bullet_list_content: { flex: 1 },
    ordered_list_content: { flex: 1 },
    code_inline: {
      color: theme.textPrimary,
      backgroundColor: theme.surface,
      borderColor: theme.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: tokens.radius.sm,
      paddingHorizontal: 5,
      fontFamily: tokens.typography.fontFamily.mono,
      fontSize: 12,
    },
    code_block: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.mono,
      fontSize: 12,
      lineHeight: 18,
    },
    code_block_container: {
      padding: tokens.spacing.md,
      marginVertical: tokens.spacing.xs,
      borderRadius: tokens.radius.md,
      borderCurve: 'continuous',
      backgroundColor: theme.surface,
      borderColor: theme.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
    },
    table: {
      overflow: 'hidden',
      borderRadius: tokens.radius.md,
      borderCurve: 'continuous',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    thead: { backgroundColor: theme.surfaceElevated },
    tbody: { backgroundColor: theme.surface },
    tr: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    th: {
      minWidth: 112,
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    td: {
      minWidth: 112,
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    thText: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.bodyBold,
      fontSize: 12,
      lineHeight: 17,
    },
    tdText: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.body,
      fontSize: 12,
      lineHeight: 17,
    },
    tableScroll: { maxWidth: '100%', marginVertical: tokens.spacing.xs },
    tableScrollContent: { flexGrow: 1 },
    blockquote: {
      borderLeftWidth: 2,
      borderColor: theme.accentPrimary,
      backgroundColor: theme.surface,
      paddingHorizontal: 10,
      marginVertical: 5,
    },
    hr: { backgroundColor: theme.borderSubtle, height: StyleSheet.hairlineWidth },
    link: { color: theme.accentPrimary, textDecorationLine: 'underline' },
  });

  return <Markdown rules={tableRules} style={markdownStyles}>{content}</Markdown>;
}

const styles = StyleSheet.create({
  copyableCard: {
    gap: tokens.spacing.sm,
    marginVertical: tokens.spacing.xs,
    padding: tokens.spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: tokens.radius.md,
    borderCurve: 'continuous',
  },
  copyableHeader: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  copyableLabel: {
    flex: 1,
    fontFamily: tokens.typography.fontFamily.bodyBold,
    fontSize: tokens.typography.size.caption,
    textTransform: 'capitalize',
  },
  copyableButton: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.sm,
    borderRadius: tokens.radius.pill,
  },
  copyableButtonText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  expandBlock: {
    alignSelf: 'flex-start',
    paddingVertical: tokens.spacing.xs,
  },
  expandBlockText: {
    fontFamily: tokens.typography.fontFamily.bodyMedium,
    fontSize: tokens.typography.size.caption,
  },
  copyableText: {
    fontSize: tokens.typography.size.small,
    lineHeight: 19,
  },
  copyableError: {
    fontFamily: tokens.typography.fontFamily.body,
    fontSize: tokens.typography.size.caption,
  },
});
