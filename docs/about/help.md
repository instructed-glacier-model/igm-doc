# Need help?

## Discord chat server

The IGM Discord server is the main channel for questions, discussion and troubleshooting among users and developers (GitHub Discussions is not enabled on the repository; use GitHub [issues](https://github.com/instructed-glacier-model/igm/issues) for bug reports). To join, ask <guillaume.jouvet@unil.ch> for an invitation link by email.

## Support guidelines

When you ask developers or other users for help with an issue, share a **fully reproducible** and **well-organized** setup folder: it saves everyone time. Provide a download link or, better, access to a GitHub repository, with the folder structured as follows:

* A sub-folder (e.g. `experiment`) containing the parameter file.
* A sub-folder (e.g. `data`) containing the input data (if applicable).
* A sub-folder (e.g. `user`) containing user modules (if applicable).
* A ReadMe file that includes
    1. The exact version of IGM (tag or version to check out; it is written in the `version.txt` file of each run folder).
    2. The command to run to reproduce the error (e.g. `igm_run +experiment=params`).
    3. A clear description of the issue.
    4. (Optional) The version of external libraries, if relevant (e.g. TensorFlow, xarray).
