// src/components/common/RichText.js
//
// Shows text that may contain simple HTML (<p>, <strong>, <em>, <u>, <ul>/<ol>/<li>, <br> ...)
// as styled React Native text. Plain text renders as-is. Use `numberOfLines` for previews.

import React, { useMemo } from 'react';
import { Text } from 'react-native';
import { htmlToRuns } from '../../utils/richText';

export default function RichText({ html, style, numberOfLines }) {
    const runs = useMemo(() => htmlToRuns(html), [html]);
    if (!runs.length) return null;
    return (
        <Text style={style} numberOfLines={numberOfLines}>
            {runs.map((r, i) => (
                <Text
                    key={i}
                    style={{
                        fontWeight: r.bold ? '800' : undefined,
                        fontStyle: r.italic ? 'italic' : undefined,
                        textDecorationLine: r.underline && r.strike ? 'underline line-through' : r.underline ? 'underline' : r.strike ? 'line-through' : undefined,
                    }}
                >
                    {r.text}
                </Text>
            ))}
        </Text>
    );
}
