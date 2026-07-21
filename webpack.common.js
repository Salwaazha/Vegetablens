const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = {
  entry: {
    app: path.resolve(__dirname, 'src/scripts/index.js'),
  },
  output: {
    filename: '[name].bundle.js',
    path: path.resolve(__dirname, 'dist'),
  },
  module: {
    rules: [
      {
        test: /\.(png|jpe?g|gif)$/i,
        type: 'asset/resource',
      },
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      },
      {
        test: /\.css$/i,
        use: ['style-loader', 'css-loader'],
      },
    ],
    parser: {
      javascript: {
        importMeta: true,
      },
    },
  },
  resolve: {
    // Transformers.js punya jalur kode opsional untuk lingkungan Node.js
    // (memakai `sharp` untuk image processing & `onnxruntime-node` untuk
    // backend native), yang di-guard dengan pengecekan environment tapi
    // tetap dianalisis Webpack saat bundling untuk browser. Tanpa fallback
    // ini, bundle akan error saat runtime (`__webpack_module__ is not
    // defined`) karena Webpack salah meng-inject reference ke modul yang
    // sebenarnya tidak pernah dipakai di browser.
    // Referensi: https://huggingface.co/docs/transformers.js/en/tutorials/next
    fallback: {
      fs: false,
      path: false,
      url: false,
      crypto: false,
    },
    alias: {
      sharp$: false,
      'onnxruntime-node$': false,
    },
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: path.resolve(__dirname, 'src/index.html'),
      scriptLoading: 'module',
    }),
    // Salin aset statis yang tidak diimpor lewat JS/CSS: manifest, ikon,
    // favicon (dari src/public) dan berkas model TensorFlow.js (dari src/model)
    // supaya tersedia di root & /model saat production build.
    new CopyWebpackPlugin({
      patterns: [
        { from: path.resolve(__dirname, 'src/public'), to: '.' },
        { from: path.resolve(__dirname, 'src/model'), to: 'model' },
      ],
    }),
  ],
  stats: {
    warningsFilter: /import\.meta/,
  },
};
