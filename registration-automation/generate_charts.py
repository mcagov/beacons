#!/usr/bin/env python3
import json
import os
import sys
from datetime import datetime

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
from matplotlib.backends.backend_pdf import PdfPages
import numpy as np


def load_data(results_file):
    with open(results_file) as f:
        raw = json.load(f)

    def get_field(row, name, default='0'):
        return next((item['value'] for item in row if item['field'] == name), default)

    rows = sorted(
        [(get_field(r, 'day', None), int(get_field(r, 'registrations_succeeded')), int(get_field(r, 'registrations_failed')))
         for r in raw['results']],
        key=lambda x: x[0]
    )
    days   = [r[0].split(' ')[0] for r in rows]
    labels = [datetime.strptime(d, '%Y-%m-%d').strftime('%d/%m') for d in days]
    return days, labels, [r[1] for r in rows], [r[2] for r in rows]


def add_chart_page(pdf, labels, values, days, title, color):
    fig = plt.figure(figsize=(10, 9))
    gs = gridspec.GridSpec(2, 1, height_ratios=[1.4, 1], hspace=0.4)

    ax_chart = fig.add_subplot(gs[0])
    x = np.arange(len(labels))
    ax_chart.bar(x, values, color=color, width=0.6)
    ax_chart.set_title(title, loc='left', fontsize=11, pad=8)
    ax_chart.set_xticks(x)
    sparse_labels = [l if i % 5 == 0 else '' for i, l in enumerate(labels)]
    ax_chart.set_xticklabels(sparse_labels, fontsize=8)
    ax_chart.set_ylim(bottom=0)
    ax_chart.spines['top'].set_visible(False)
    ax_chart.spines['right'].set_visible(False)
    ax_chart.grid(axis='y', linestyle='-', alpha=0.3, color='#cccccc')
    ax_chart.set_axisbelow(True)

    ax_table = fig.add_subplot(gs[1])
    ax_table.axis('off')
    total = sum(values)
    col_labels = labels + ['Total']
    col_values = [str(v) for v in values] + [str(total)]
    table = ax_table.table(
        cellText=[col_labels, col_values],
        rowLabels=['Date', 'Count'],
        cellLoc='center',
        loc='center',
    )
    table.auto_set_font_size(False)
    table.set_fontsize(7)
    for row in range(2):
        table[(row, -1)].set_facecolor(color)
        table[(row, -1)].set_text_props(color='white', fontweight='bold')
    n_data_cols = len(col_labels)
    for col in range(n_data_cols - 1):
        bg = '#f2f2f2' if col % 2 == 0 else 'white'
        for row in range(2):
            table[(row, col)].set_facecolor(bg)
    for row in range(2):
        table[(row, n_data_cols - 1)].set_facecolor(color)
        table[(row, n_data_cols - 1)].set_text_props(color='white', fontweight='bold')
    table.auto_set_column_width([-1] + list(range(n_data_cols)))

    pdf.savefig(fig, bbox_inches='tight')
    plt.close(fig)


def main():
    if len(sys.argv) != 2:
        print(f"Usage: {sys.argv[0]} <results.json>", file=sys.stderr)
        sys.exit(1)

    results_file = sys.argv[1]
    days, labels, succeeded, failed = load_data(results_file)

    output_dir = os.environ.get('OUTPUT_DIR', '.')
    filename = f"registrations_{days[0]}_{days[-1]}.pdf" if days else "registrations.pdf"
    output_path = os.path.join(output_dir, filename)

    print("Generating PDF...")
    with PdfPages(output_path) as pdf:
        add_chart_page(pdf, labels, succeeded, days, 'Registrations succeeded per day', '#4472C4')
        add_chart_page(pdf, labels, failed,    days, 'Registrations failed per day',    '#A5A5A5')

    print(f"Saved to {output_path}")


if __name__ == '__main__':
    main()
