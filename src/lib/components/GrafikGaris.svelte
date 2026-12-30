<script lang="ts">
	let { points, when, value }: { points: { label: string; total: number }[]; when: string; value: string } = $props();

	const W = 361, TOP = 80, BOTTOM = 170, END = 347;
	const min = $derived(Math.min(...points.map((p) => p.total)));
	const max = $derived(Math.max(...points.map((p) => p.total)));
	const y = (v: number) => BOTTOM - ((v - min) / (max - min || 1)) * (BOTTOM - TOP);
	const step = $derived(END / (points.length - 1));
	// Saldo berubah terutama saat gajian di akhir bulan, jadi garisnya datar lalu bergerak.
	const path = $derived(
		points
			.map((p, i) => {
				const x = i * step;
				if (i === 0) return `M0 ${y(p.total)}`;
				const before = points[i - 1].total;
				return `L${x - step * 0.34} ${y(before + (p.total - before) * 0.1)} L${x} ${y(p.total)}`;
			})
			.join(' ')
	);
	const last = $derived(y(points[points.length - 1].total));
	const id = $props.id();
</script>

<div class="grafik">
	<svg viewBox="0 0 {W} 204" role="img" aria-label="Total saldo dari {points[0].label} sampai {points[points.length - 1].label}">
		<defs>
			<linearGradient id="{id}-isi" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#fff" stop-opacity=".34" /><stop offset="1" stop-color="#fff" stop-opacity="0" />
			</linearGradient>
			<radialGradient id="{id}-nyala">
				<stop offset="0" stop-color="#fff" stop-opacity=".85" /><stop offset="1" stop-color="#fff" stop-opacity="0" />
			</radialGradient>
		</defs>
		<path d="{path} L{END} 180 L0 180 Z" fill="url(#{id}-isi)" />
		<path d={path} fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
		<path d="M{END} {last}V180" stroke="#fff" stroke-opacity=".6" />
		<circle cx={END} cy={last} r="20" fill="url(#{id}-nyala)" />
		<circle cx={END} cy={last} r="6" fill="#fff" />
	</svg>
	<div class="nilai">
		<span class="caption redup">{when}</span>
		<span class="sub tebal angka">{value}</span>
	</div>
	<div class="label caption">{#each points as p (p.label)}<span>{p.label}</span>{/each}</div>
</div>

<style>
	.grafik {
		position: relative;
		margin-top: 8px;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.nilai {
		position: absolute;
		right: 0;
		top: 0;
		padding: 8px 14px;
		border-radius: 14px;
		background: var(--card);
		box-shadow: var(--kartu-shadow);
		display: flex;
		flex-direction: column;
	}
	.label {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		justify-content: space-between;
	}
</style>
